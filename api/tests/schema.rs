//! The Toasty models (`db::models()`) must match the latest migration snapshot in `db/`.
//! Otherwise a model was changed without `toasty migration generate`, and the database the
//! migrations build differs from what the code expects. This asks Toasty the same question
//! `migration generate` does (sandbox-kmp-ktor-swift-remix's `DatabaseSchemaTest` checks the
//! same thing with Exposed).

mod common;

use std::path::{Path, PathBuf};

use common::TestApp;
use toasty::{
    migration::{self, History, Snapshot},
    schema::{
        db::{Migration, Schema},
        diff::RenameHints,
    },
};

fn migrations_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("db")
}

/// The schema of every snapshot in `history.toml`, oldest first.
fn snapshots() -> Vec<(String, Schema)> {
    let dir = migrations_dir();
    let history = History::load_or_default(dir.join("history.toml")).expect("read history.toml");
    history
        .entries()
        .iter()
        .map(|entry| {
            let snapshot = Snapshot::load(dir.join("snapshots").join(&entry.snapshot_name))
                .unwrap_or_else(|error| panic!("read {}: {error}", entry.snapshot_name));
            (entry.snapshot_name.clone(), snapshot.schema)
        })
        .collect()
}

/// The SQL `migration generate` would write to go from `previous` to the models' schema.
fn pending_migration(app: &TestApp, previous: &Schema) -> Option<String> {
    let models = Schema::clone(&app.db.schema().db);
    migration::generate(app.db.driver(), previous, &models, &RenameHints::default()).map(
        |generated| {
            let Migration::Sql(sql) = generated.migration;
            sql
        },
    )
}

#[tokio::test]
async fn the_models_match_the_latest_snapshot() {
    let app = TestApp::new().await;
    let (name, latest) = snapshots().pop().expect("at least one migration");

    if let Some(sql) = pending_migration(&app, &latest) {
        panic!(
            "the models differ from db/snapshots/{name}; run \
             `cargo run --bin toasty -- migration generate --name <name>` (AGENTS.md, \
             \"Migrations\"). It would write:\n{sql}"
        );
    }
}

/// Guards the check above: an older snapshot must count as different.
#[tokio::test]
async fn an_older_snapshot_counts_as_different() {
    let app = TestApp::new().await;
    let (name, first) = snapshots().into_iter().next().expect("a first migration");

    let sql = pending_migration(&app, &first)
        .unwrap_or_else(|| panic!("{name} should differ from the models"));
    assert!(sql.contains("users"), "{sql}");
}
