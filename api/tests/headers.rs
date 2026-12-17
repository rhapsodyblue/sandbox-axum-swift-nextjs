//! Response headers every route shares: the security headers and `X-Request-ID`.

mod common;

use axum::{
    body::Body,
    http::{Method, Request, StatusCode},
};
use common::{TestApp, assert_security_headers};

#[tokio::test]
async fn every_response_has_the_security_headers() {
    let app = TestApp::new().await;

    let ok = app.get("/api/health").await;
    assert_eq!(ok.status, StatusCode::OK);
    assert_security_headers(&ok.headers);

    let not_found = app.get("/nope").await;
    assert_eq!(not_found.status, StatusCode::NOT_FOUND);
    assert_security_headers(&not_found.headers);

    let unauthorized = app
        .request_with_token(Method::GET, "/api/tasks", None, None)
        .await;
    assert_eq!(unauthorized.status, StatusCode::UNAUTHORIZED);
    assert_security_headers(&unauthorized.headers);

    let malformed = app
        .request(Method::POST, "/api/tasks", Some("{not json"))
        .await;
    assert_eq!(malformed.status, StatusCode::BAD_REQUEST);
    assert_security_headers(&malformed.headers);

    let created = app.create_task("Headers").await;
    let deleted = app
        .delete(&format!("/api/tasks/{}", created["id"].as_str().unwrap()))
        .await;
    assert_eq!(deleted.status, StatusCode::NO_CONTENT);
    assert_security_headers(&deleted.headers);
}

fn health_with_request_ids(ids: &[&str]) -> Request<Body> {
    let mut builder = Request::builder().uri("/api/health");
    for id in ids {
        builder = builder.header("x-request-id", *id);
    }
    builder.body(Body::empty()).unwrap()
}

/// The echoed ID, which must be a fresh UUID when the client's was dropped.
fn echoed_id(response: &common::TestResponse) -> String {
    let values: Vec<_> = response.headers.get_all("x-request-id").iter().collect();
    assert_eq!(values.len(), 1, "{:?}", response.headers);
    values[0].to_str().unwrap().to_owned()
}

#[tokio::test]
async fn a_valid_client_request_id_is_echoed() {
    let app = TestApp::new().await;
    let id = "web:0190f4b2-7c1e_7a3b.9d2f";
    let response = app.send(health_with_request_ids(&[id])).await;
    assert_eq!(echoed_id(&response), id);
}

#[tokio::test]
async fn an_invalid_client_request_id_is_replaced() {
    let app = TestApp::new().await;
    let too_long = "a".repeat(201);
    for ids in [
        vec![too_long.as_str()],
        vec!["has space"],
        vec!["{\"json\":true}"],
        vec!["first", "second"],
    ] {
        let response = app.send(health_with_request_ids(&ids)).await;
        let echoed = echoed_id(&response);
        assert!(
            echoed.parse::<uuid::Uuid>().is_ok(),
            "{ids:?} was echoed as {echoed}"
        );
    }
}

#[tokio::test]
async fn a_missing_request_id_is_generated() {
    let app = TestApp::new().await;
    let response = app.send(health_with_request_ids(&[])).await;
    assert!(echoed_id(&response).parse::<uuid::Uuid>().is_ok());
}
