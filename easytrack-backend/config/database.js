
require("dotenv").config();

const mysql = require("mysql2/promise");

// ==========================================
// VALIDAR CONFIGURAÇÕES
// ==========================================

const DB_HOST = process.env.DB_HOST;
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_USER = process.env.DB_USER;
const DB_PASSWORD = process.env.DB_PASSWORD;
const DB_NAME = process.env.DB_NAME;

if (!DB_HOST || !DB_USER || !DB_NAME) {
    throw new Error(
        "Configuração da base de dados incompleta. Verifica o ficheiro .env."
    );
}

if (!Number.isInteger(DB_PORT) || DB_PORT <= 0 || DB_PORT > 65535) {
    throw new Error("DB_PORT inválida no ficheiro .env.");
}

// ==========================================
// CRIAR POOL DE LIGAÇÕES
// ==========================================

const pool = mysql.createPool({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    connectTimeout: 10000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,

    timezone: "local"
});

// ==========================================
// EXPORTAR POOL
// ==========================================

module.exports = pool;
