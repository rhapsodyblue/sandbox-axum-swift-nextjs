use std::fmt;

use anyhow::Context;

/// Runtime configuration read from environment variables. `Debug` hides the database
/// credentials and the JWT secret, so the value can be logged.
#[derive(Clone)]
pub struct Config {
    pub port: u16,
    pub log_level: String,
    pub database_url: String,
    /// HS256 key for access tokens (`JWT_SECRET`, at least 32 bytes).
    pub jwt_secret: String,
}

impl Config {
    pub fn from_env() -> anyhow::Result<Self> {
        let port = match std::env::var("PORT") {
            Ok(value) => value.parse().context("PORT must be a port number")?,
            Err(_) => 3000,
        };
        let log_level = std::env::var("LOG_LEVEL").unwrap_or_else(|_| "info".to_owned());
        let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL must be set")?;
        let jwt_secret = std::env::var("JWT_SECRET").context("JWT_SECRET must be set")?;
        Ok(Self {
            port,
            log_level,
            database_url,
            jwt_secret,
        })
    }
}

impl fmt::Debug for Config {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("Config")
            .field("port", &self.port)
            .field("log_level", &self.log_level)
            .field("database_url", &redact_credentials(&self.database_url))
            .field("jwt_secret", &"***")
            .finish()
    }
}

/// `postgres://user:password@host/db` → `postgres://***@host/db`. A URL without credentials
/// is returned as is; one that can't be split is hidden completely.
fn redact_credentials(url: &str) -> String {
    match url.split_once("://") {
        Some((scheme, rest)) => match rest.rsplit_once('@') {
            Some((_, host)) => format!("{scheme}://***@{host}"),
            None => url.to_owned(),
        },
        None => "***".to_owned(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn debug_hides_the_secrets() {
        let config = Config {
            port: 3000,
            log_level: "info".to_owned(),
            database_url: "postgres://postgres:hunter2@postgres:5432/app".to_owned(),
            jwt_secret: "jwt-secret-jwt-secret-jwt-secret-!!".to_owned(),
        };
        let debug = format!("{config:?}");
        assert!(!debug.contains("hunter2"), "{debug}");
        assert!(!debug.contains("postgres:hunter2"), "{debug}");
        assert!(!debug.contains("jwt-secret"), "{debug}");
        assert!(
            debug.contains("postgres://***@postgres:5432/app"),
            "{debug}"
        );
        assert!(debug.contains("port: 3000"), "{debug}");
    }

    #[test]
    fn redacts_only_credentials() {
        assert_eq!(
            redact_credentials("postgres://u:p@h/db"),
            "postgres://***@h/db"
        );
        assert_eq!(
            redact_credentials("postgres://u:p@ss@h/db"),
            "postgres://***@h/db"
        );
        assert_eq!(redact_credentials("postgres://h/db"), "postgres://h/db");
        assert_eq!(redact_credentials("not a url with u:p@h"), "***");
    }
}
