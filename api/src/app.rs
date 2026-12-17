use axum::{
    Json, Router,
    extract::Request,
    http::{HeaderName, HeaderValue, StatusCode, header},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::get,
};
use serde_json::json;
use tower_http::{
    request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer},
    set_header::SetResponseHeaderLayer,
    trace::{DefaultOnResponse, TraceLayer},
};
use tracing::Level;

use crate::{auth, state::AppState, tasks};

const REQUEST_ID: HeaderName = HeaderName::from_static("x-request-id");
/// The longest client `X-Request-ID` that is kept (longer ones are replaced).
const REQUEST_ID_MAX_LENGTH: usize = 200;

/// Headers on every response, errors and the 404 fallback included. The API serves JSON
/// only, so nothing may be sniffed, framed, or loaded from it as a document.
const SECURITY_HEADERS: [(HeaderName, &str); 4] = [
    (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
    (header::X_FRAME_OPTIONS, "DENY"),
    (header::REFERRER_POLICY, "no-referrer"),
    (
        header::CONTENT_SECURITY_POLICY,
        "default-src 'none'; frame-ancestors 'none'",
    ),
];

/// Builds the application router. Tests call this directly with `tower::ServiceExt::oneshot`.
pub fn router(state: AppState) -> Router {
    let api = Router::new()
        .route("/health", get(health))
        .nest("/auth", auth::routes())
        .nest("/tasks", tasks::routes());

    let router = Router::new()
        .nest("/api", api)
        .fallback(not_found)
        .with_state(state)
        .layer(
            // One INFO line per request (on response) carrying the span fields.
            TraceLayer::new_for_http()
                .on_request(())
                .on_eos(())
                .on_response(DefaultOnResponse::new().level(Level::INFO))
                .make_span_with(|request: &Request<_>| {
                    let request_id = request
                        .headers()
                        .get(&REQUEST_ID)
                        .and_then(|value| value.to_str().ok())
                        .unwrap_or_default();
                    // The path is logged without the query string.
                    tracing::info_span!(
                        "request",
                        method = %request.method(),
                        path = request.uri().path(),
                        request_id,
                    )
                }),
        )
        .layer(PropagateRequestIdLayer::new(REQUEST_ID))
        .layer(SetRequestIdLayer::new(REQUEST_ID, MakeRequestUuid))
        // Runs before `SetRequestIdLayer`, so a dropped ID is replaced with a new UUID.
        .layer(middleware::from_fn(drop_invalid_request_id));

    SECURITY_HEADERS
        .into_iter()
        .fold(router, |router, (name, value)| {
            router.layer(SetResponseHeaderLayer::overriding(
                name,
                HeaderValue::from_static(value),
            ))
        })
}

/// Removes a client `X-Request-ID` that is not one short token of `[A-Za-z0-9._:-]` (or that
/// is sent more than once). The ID is logged and echoed, so it must not carry line breaks,
/// spaces, or arbitrary amounts of text.
async fn drop_invalid_request_id(mut request: Request, next: Next) -> Response {
    let values = request.headers().get_all(&REQUEST_ID);
    let mut iter = values.iter();
    if let Some(first) = iter.next()
        && (iter.next().is_some() || !is_valid_request_id(first.as_bytes()))
    {
        request.headers_mut().remove(&REQUEST_ID);
    }
    next.run(request).await
}

fn is_valid_request_id(value: &[u8]) -> bool {
    (1..=REQUEST_ID_MAX_LENGTH).contains(&value.len())
        && value
            .iter()
            .all(|byte| byte.is_ascii_alphanumeric() || b"-_.:".contains(byte))
}

async fn health() -> impl IntoResponse {
    Json(json!({ "status": "ok" }))
}

async fn not_found() -> impl IntoResponse {
    (StatusCode::NOT_FOUND, Json(json!({ "error": "Not Found" })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn request_ids_are_short_tokens() {
        assert!(is_valid_request_id(b"0190f4b2-7c1e-7a3b-9d2f-1a2b3c4d5e6f"));
        assert!(is_valid_request_id(b"web:abc_1.2"));
        assert!(is_valid_request_id(&[b'a'; REQUEST_ID_MAX_LENGTH]));

        assert!(!is_valid_request_id(b""));
        assert!(!is_valid_request_id(&[b'a'; REQUEST_ID_MAX_LENGTH + 1]));
        assert!(!is_valid_request_id(b"has space"));
        assert!(!is_valid_request_id(b"line\nbreak"));
        assert!(!is_valid_request_id("日本語".as_bytes()));
        assert!(!is_valid_request_id(b"{\"json\":1}"));
    }
}
