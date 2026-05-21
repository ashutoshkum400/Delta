-- Migration: create tables for user search and relationships
-- Adjust the database name or engine as needed; this is for MySQL.

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  location VARCHAR(255),
  bio TEXT,
  interests JSON,
  dob DATE,
  last_active BIGINT,
  device_type VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS relationships (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  follower_id VARCHAR(255) NOT NULL,
  followed_id VARCHAR(255) NOT NULL,
  status ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_relation (follower_id, followed_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS likes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  liked_user_id VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_like (user_id, liked_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE relationships
  MODIFY follower_id VARCHAR(255) NOT NULL,
  MODIFY followed_id VARCHAR(255) NOT NULL;

ALTER TABLE likes
  MODIFY user_id VARCHAR(255) NOT NULL,
  MODIFY liked_user_id VARCHAR(255) NOT NULL;

CREATE TABLE IF NOT EXISTS messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id VARCHAR(120) UNIQUE,
  sender_email VARCHAR(255) NOT NULL,
  sender_name VARCHAR(255),
  receiver_email VARCHAR(255) NOT NULL,
  receiver_name VARCHAR(255),
  body TEXT NOT NULL,
  status ENUM('sent','delivered','read') NOT NULL DEFAULT 'sent',
  device_type VARCHAR(50),
  created_at BIGINT NOT NULL,
  read_at BIGINT,
  INDEX idx_message_pair_time (sender_email, receiver_email, created_at),
  INDEX idx_message_receiver_time (receiver_email, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
