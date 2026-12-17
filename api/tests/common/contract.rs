//! Checks every test response against `openapi/openapi.yaml`, so the contract the iOS and web
//! clients are built on can't drift from the handlers.
//!
//! `TestApp::send` calls `check` for each response. A request whose path is not in the
//! contract (unknown routes, which the tests send on purpose) is skipped. For a path that is:
//! the status must be one the operation documents, a JSON body must match the documented
//! schema (formats such as `uuid` and `date-time` included), and a status without content
//! must come without a body. The contract is OpenAPI 3.1, whose schemas are JSON Schema
//! 2020-12, so `jsonschema` validates them as they are.

use std::{fs, path::Path, sync::OnceLock};

use axum::http::{Method, StatusCode};
use jsonschema::Draft;
use serde_json::Value;

/// The contract's `servers.url`: paths in the document leave it out.
const BASE_PATH: &str = "/api";

fn document() -> &'static Value {
    static DOCUMENT: OnceLock<Value> = OnceLock::new();
    DOCUMENT.get_or_init(|| {
        let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../openapi/openapi.yaml");
        let text = fs::read_to_string(&path)
            .unwrap_or_else(|error| panic!("read {}: {error}", path.display()));
        serde_yaml_ng::from_str(&text).expect("parse openapi.yaml")
    })
}

/// Follows a local `$ref` (`#/components/...`), if any.
fn resolve(value: &Value) -> &Value {
    match value.get("$ref").and_then(Value::as_str) {
        Some(reference) => document()
            .pointer(reference.trim_start_matches('#'))
            .unwrap_or_else(|| panic!("openapi.yaml has no {reference}")),
        None => value,
    }
}

/// The contract's path template for a request path (`/api/tasks/abc` → `/tasks/{id}`).
pub fn path_template(path: &str) -> Option<&'static str> {
    let path = path.strip_prefix(BASE_PATH)?;
    let segments: Vec<_> = path.split('/').collect();
    document()["paths"]
        .as_object()?
        .keys()
        .map(String::as_str)
        .find(|template| {
            let parts: Vec<_> = template.split('/').collect();
            parts.len() == segments.len()
                && parts.iter().zip(&segments).all(|(part, segment)| {
                    part == segment || (part.starts_with('{') && !segment.is_empty())
                })
        })
}

/// Panics when the response breaks the contract; see the module docs.
pub fn check(method: &Method, path: &str, status: StatusCode, body: &Value) {
    let Some(template) = path_template(path) else {
        return;
    };
    let operation = format!("{method} {BASE_PATH}{template}");
    let Some(responses) =
        document()["paths"][template][method.as_str().to_lowercase()].get("responses")
    else {
        panic!("{operation} is not in openapi.yaml (status {status})");
    };
    let Some(response) = responses.get(status.as_str()) else {
        panic!("{operation} answered {status}, which openapi.yaml does not document: {body}");
    };
    let schema = resolve(response)
        .pointer("/content/application~1json/schema")
        .map(resolve);

    match (schema, body) {
        (None, Value::Null) => {}
        (None, _) => panic!("{operation} {status} has no body in openapi.yaml, got {body}"),
        (Some(_), Value::Null) => panic!("{operation} {status} must have a JSON body"),
        (Some(schema), _) => {
            // The schema is validated as its own document, so its `#/components/...`
            // references need the components next to it.
            let mut schema = schema.clone();
            if let Some(object) = schema.as_object_mut() {
                object.insert("components".to_owned(), document()["components"].clone());
            }
            let validator = jsonschema::options()
                .with_draft(Draft::Draft202012)
                .should_validate_formats(true)
                .build(&schema)
                .unwrap_or_else(|error| panic!("{operation} {status}: invalid schema: {error}"));
            let errors: Vec<_> = validator
                .iter_errors(body)
                .map(|error| format!("{} at {}", error, error.instance_path()))
                .collect();
            assert!(
                errors.is_empty(),
                "{operation} {status} does not match openapi.yaml:\n{}\nbody: {body}",
                errors.join("\n")
            );
        }
    }
}
