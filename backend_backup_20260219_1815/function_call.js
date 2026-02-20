const relaxedRecommendation= require("./functions/relaxedRecommendation.js");
const express = require("express");
// db/db.js

const Database = require("better-sqlite3");
const path = require("path");
const app = express();
app.use(express.json());
const DB_FILE = path.join(__dirname, "./db/app.db");

// Create/connect to SQLite DB file (auto-creates app.db if missing)
const db = new Database(DB_FILE);

const results = relaxedRecommendation(db, {
first_name:"Andrew",
speciality: "Cardiologist",
practice_name: "ass"
});

console.log(results);
