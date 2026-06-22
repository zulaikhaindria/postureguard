-- backend/config/schema.sql

DROP DATABASE IF EXISTS postureguard;

CREATE DATABASE postureguard
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE postureguard;

CREATE TABLE users (
  id          INT           NOT NULL AUTO_INCREMENT,
  username    VARCHAR(50)   NOT NULL,
  password    VARCHAR(255)  NOT NULL,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login  DATETIME      NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_username (username)
);

CREATE TABLE sessions (
  id           INT      NOT NULL AUTO_INCREMENT,
  user_id      INT      NOT NULL,
  duration     INT      NOT NULL DEFAULT 0,
  good_count   INT      NOT NULL DEFAULT 0,
  bad_count    INT      NOT NULL DEFAULT 0,
  score        TINYINT  NOT NULL DEFAULT 0,
  alert_count  INT      NOT NULL DEFAULT 0,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_created_at (created_at)
);