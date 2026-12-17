//! Guards the contract check that `TestApp::send` runs on every response (`common::contract`):
//! it must find the operation and fail on responses that break openapi.yaml.

mod common;

use axum::http::{Method, StatusCode};
use common::contract::{check, path_template};
use serde_json::{Value, json};

fn task() -> Value {
    json!({
        "id": "0190f4b2-7c1e-7a3b-9d2f-1a2b3c4d5e6f",
        "title": "Write the contract test",
        "description": null,
        "status": "TODO",
        "priority": "MEDIUM",
        "dueDate": null,
        "createdAt": "2026-12-17T12:00:00.000Z",
        "updatedAt": "2026-12-17T12:00:00.000Z"
    })
}

#[test]
fn finds_path_templates() {
    assert_eq!(path_template("/api/tasks"), Some("/tasks"));
    assert_eq!(path_template("/api/tasks/not-a-uuid"), Some("/tasks/{id}"));
    assert_eq!(path_template("/api/auth/me"), Some("/auth/me"));
    assert_eq!(path_template("/api/nope"), None);
    assert_eq!(path_template("/nope"), None);
    assert_eq!(path_template("/api/tasks/"), None);
}

#[test]
fn accepts_responses_that_match() {
    let id = "/api/tasks/0190f4b2-7c1e-7a3b-9d2f-1a2b3c4d5e6f";
    check(&Method::GET, id, StatusCode::OK, &task());
    check(&Method::GET, "/api/tasks", StatusCode::OK, &json!([task()]));
    check(&Method::DELETE, id, StatusCode::NO_CONTENT, &Value::Null);
    check(
        &Method::GET,
        "/api/nope",
        StatusCode::NOT_FOUND,
        &json!({ "error": "Not Found" }),
    );
}

#[test]
#[should_panic(expected = "does not match openapi.yaml")]
fn rejects_a_wrong_format() {
    let mut body = task();
    body["id"] = json!("not-a-uuid");
    check(&Method::GET, "/api/tasks", StatusCode::OK, &json!([body]));
}

#[test]
#[should_panic(expected = "does not match openapi.yaml")]
fn rejects_a_missing_field() {
    let mut body = task();
    body.as_object_mut().unwrap().remove("status");
    check(&Method::POST, "/api/tasks", StatusCode::CREATED, &body);
}

#[test]
#[should_panic(expected = "does not document")]
fn rejects_an_undocumented_status() {
    check(
        &Method::GET,
        "/api/health",
        StatusCode::IM_A_TEAPOT,
        &json!({ "error": "Teapot" }),
    );
}

#[test]
#[should_panic(expected = "has no body in openapi.yaml")]
fn rejects_a_body_where_none_is_documented() {
    check(
        &Method::DELETE,
        "/api/tasks/0190f4b2-7c1e-7a3b-9d2f-1a2b3c4d5e6f",
        StatusCode::NO_CONTENT,
        &json!({}),
    );
}
