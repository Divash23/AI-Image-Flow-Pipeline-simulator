CREATE DATABASE IF NOT EXISTS components;
USE components;

CREATE TABLE IF NOT EXISTS results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    component_id VARCHAR(255),
    inspection_result VARCHAR(255),
    storage_filename VARCHAR(255)
);
