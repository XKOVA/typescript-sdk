-- Apply through your application's normal migration process, to its own database.
CREATE TABLE xkova_helper_checkpoints (
  namespace text NOT NULL,
  reference text NOT NULL,
  envelope bytea NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (namespace, reference)
);
CREATE INDEX xkova_helper_checkpoints_expiry ON xkova_helper_checkpoints (expires_at);
