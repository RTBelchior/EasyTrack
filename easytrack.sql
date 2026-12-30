-- ============================================================
-- EasyTrack - Base de dados (MySQL 8.0.16+)
-- ============================================================

CREATE DATABASE IF NOT EXISTS easytrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE easytrack;

-- ============================================================
-- 1. UTILIZADORES E ORGANIZAÇÃO
-- ============================================================

CREATE TABLE utilizador (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome            VARCHAR(100) NOT NULL,
  email           VARCHAR(150) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  data_nascimento DATE NULL,
  sexo            ENUM('M','F','outro') NULL,
  altura_cm       SMALLINT UNSIGNED NULL,
  peso_kg         DECIMAL(5,2) NULL,
  fc_max          SMALLINT UNSIGNED NULL COMMENT 'Se nulo, calcula-se pela idade',
  criado_em       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_utilizador_email (email)
) ENGINE=InnoDB;

CREATE TABLE clube (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome      VARCHAR(100) NOT NULL,
  logo_url  VARCHAR(255) NULL,
  pais      VARCHAR(60) NULL,
  cidade    VARCHAR(60) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE equipa (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  clube_id   INT UNSIGNED NOT NULL,
  nome       VARCHAR(100) NOT NULL,
  escalao    VARCHAR(50) NULL COMMENT 'ex.: seniores, sub-19',
  modalidade VARCHAR(50) NOT NULL DEFAULT 'futebol',
  PRIMARY KEY (id),
  KEY idx_equipa_clube (clube_id),
  CONSTRAINT fk_equipa_clube FOREIGN KEY (clube_id)
    REFERENCES clube (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE membro_clube (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  utilizador_id INT UNSIGNED NOT NULL,
  clube_id      INT UNSIGNED NOT NULL,
  papel         ENUM('admin','treinador','staff_medico','jogador') NOT NULL,
  ativo         BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  UNIQUE KEY uq_membro (utilizador_id, clube_id, papel),
  KEY idx_membro_clube (clube_id),
  CONSTRAINT fk_membro_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE,
  CONSTRAINT fk_membro_clube FOREIGN KEY (clube_id)
    REFERENCES clube (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE equipa_jogador (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  equipa_id       INT UNSIGNED NOT NULL,
  utilizador_id   INT UNSIGNED NOT NULL,
  numero_camisola TINYINT UNSIGNED NULL,
  posicao         VARCHAR(50) NULL,
  data_entrada    DATE NOT NULL,
  data_saida      DATE NULL COMMENT 'Nulo se ainda pertence à equipa',
  PRIMARY KEY (id),
  KEY idx_ej_equipa (equipa_id),
  KEY idx_ej_utilizador (utilizador_id),
  CONSTRAINT fk_ej_equipa FOREIGN KEY (equipa_id)
    REFERENCES equipa (id) ON DELETE CASCADE,
  CONSTRAINT fk_ej_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 2. HARDWARE
-- ============================================================

CREATE TABLE dispositivo (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  numero_serie    VARCHAR(50) NOT NULL,
  mac_ble         VARCHAR(17) NULL,
  endereco_zigbee VARCHAR(23) NULL,
  versao_firmware VARCHAR(20) NULL,
  clube_id        INT UNSIGNED NULL COMMENT 'Nulo se for uso pessoal',
  estado          ENUM('ativo','em_manutencao','perdido') NOT NULL DEFAULT 'ativo',
  PRIMARY KEY (id),
  UNIQUE KEY uq_dispositivo_serie (numero_serie),
  KEY idx_dispositivo_clube (clube_id),
  CONSTRAINT fk_dispositivo_clube FOREIGN KEY (clube_id)
    REFERENCES clube (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE atribuicao_dispositivo (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  dispositivo_id INT UNSIGNED NOT NULL,
  utilizador_id  INT UNSIGNED NOT NULL,
  data_inicio    DATETIME NOT NULL,
  data_fim       DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_ad_dispositivo (dispositivo_id),
  KEY idx_ad_utilizador (utilizador_id),
  CONSTRAINT fk_ad_dispositivo FOREIGN KEY (dispositivo_id)
    REFERENCES dispositivo (id) ON DELETE CASCADE,
  CONSTRAINT fk_ad_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE consola (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  clube_id           INT UNSIGNED NOT NULL,
  numero_serie       VARCHAR(50) NOT NULL,
  nome               VARCHAR(100) NULL,
  token_hash 		 VARCHAR(255) NULL,
  ultima_comunicacao DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_consola_serie (numero_serie),
  KEY idx_consola_clube (clube_id),
  CONSTRAINT fk_consola_clube FOREIGN KEY (clube_id)
    REFERENCES clube (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 3. SESSÕES E MEDIÇÕES
-- ============================================================

CREATE TABLE sessao (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tipo          ENUM('pessoal','treino','jogo') NOT NULL,
  utilizador_id INT UNSIGNED NULL COMMENT 'Só no modo pessoal',
  equipa_id     INT UNSIGNED NULL COMMENT 'Só em treino/jogo',
  consola_id    INT UNSIGNED NULL COMMENT 'Nulo no modo pessoal',
  inicio        DATETIME NOT NULL,
  fim           DATETIME NULL,
  notas         TEXT NULL,
  PRIMARY KEY (id),
  KEY idx_sessao_utilizador (utilizador_id, inicio),
  KEY idx_sessao_equipa (equipa_id, inicio),
  CONSTRAINT fk_sessao_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE,
  CONSTRAINT fk_sessao_equipa FOREIGN KEY (equipa_id)
    REFERENCES equipa (id) ON DELETE CASCADE,
  CONSTRAINT fk_sessao_consola FOREIGN KEY (consola_id)
    REFERENCES consola (id) ON DELETE SET NULL,
  CONSTRAINT ck_sessao_tipo CHECK (
    (tipo = 'pessoal' AND utilizador_id IS NOT NULL AND equipa_id IS NULL)
    OR (tipo IN ('treino','jogo') AND equipa_id IS NOT NULL)
  )
) ENGINE=InnoDB;

CREATE TABLE sessao_participante (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sessao_id      INT UNSIGNED NOT NULL,
  utilizador_id  INT UNSIGNED NOT NULL,
  dispositivo_id INT UNSIGNED NULL,
  titular        BOOLEAN NOT NULL DEFAULT TRUE,
  minuto_entrada SMALLINT UNSIGNED NULL,
  minuto_saida   SMALLINT UNSIGNED NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sp (sessao_id, utilizador_id),
  KEY idx_sp_utilizador (utilizador_id),
  KEY idx_sp_dispositivo (dispositivo_id),
  CONSTRAINT fk_sp_sessao FOREIGN KEY (sessao_id)
    REFERENCES sessao (id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE,
  CONSTRAINT fk_sp_dispositivo FOREIGN KEY (dispositivo_id)
    REFERENCES dispositivo (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Tabela que vai crescer mais.
-- Nota: o MySQL não permite chaves estrangeiras em tabelas particionadas.
-- Se mais tarde quiseres partição por data, tens de remover as FKs
-- (ou migrar esta tabela para TimescaleDB/InfluxDB).
CREATE TABLE amostra (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sessao_id       INT UNSIGNED NOT NULL,
  utilizador_id   INT UNSIGNED NOT NULL,
  dispositivo_id  INT UNSIGNED NULL,
  `timestamp`     DATETIME(3) NOT NULL,
  fc_bpm          SMALLINT UNSIGNED NULL,
  spo2            TINYINT UNSIGNED NULL,
  velocidade_kmh  DECIMAL(5,2) NULL,
  latitude        DECIMAL(9,6) NULL,
  longitude       DECIMAL(9,6) NULL,
  qualidade_sinal TINYINT UNSIGNED NULL COMMENT '0-100, para filtrar leituras más',
  bateria_pct     TINYINT UNSIGNED NULL,
  PRIMARY KEY (id),
  KEY idx_amostra_sessao_user_ts (sessao_id, utilizador_id, `timestamp`),
  KEY idx_amostra_utilizador_ts (utilizador_id, `timestamp`),
  CONSTRAINT fk_amostra_sessao FOREIGN KEY (sessao_id)
    REFERENCES sessao (id) ON DELETE CASCADE,
  CONSTRAINT fk_amostra_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE,
  CONSTRAINT fk_amostra_dispositivo FOREIGN KEY (dispositivo_id)
    REFERENCES dispositivo (id) ON DELETE SET NULL,
  CONSTRAINT ck_amostra_spo2 CHECK (spo2 IS NULL OR spo2 BETWEEN 0 AND 100)
) ENGINE=InnoDB;

CREATE TABLE resumo_sessao (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sessao_id         INT UNSIGNED NOT NULL,
  utilizador_id     INT UNSIGNED NOT NULL,
  fc_media          SMALLINT UNSIGNED NULL,
  fc_max            SMALLINT UNSIGNED NULL,
  fc_min            SMALLINT UNSIGNED NULL,
  spo2_media        TINYINT UNSIGNED NULL,
  spo2_min          TINYINT UNSIGNED NULL,
  velocidade_max    DECIMAL(5,2) NULL,
  velocidade_media  DECIMAL(5,2) NULL,
  distancia_m       INT UNSIGNED NULL,
  tempo_zona_1      INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'segundos',
  tempo_zona_2      INT UNSIGNED NOT NULL DEFAULT 0,
  tempo_zona_3      INT UNSIGNED NOT NULL DEFAULT 0,
  tempo_zona_4      INT UNSIGNED NOT NULL DEFAULT 0,
  tempo_zona_5      INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_resumo (sessao_id, utilizador_id),
  KEY idx_resumo_utilizador (utilizador_id),
  CONSTRAINT fk_resumo_sessao FOREIGN KEY (sessao_id)
    REFERENCES sessao (id) ON DELETE CASCADE,
  CONSTRAINT fk_resumo_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 4. JOGO, EVENTOS E ALERTAS
-- ============================================================

CREATE TABLE jogo (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sessao_id      INT UNSIGNED NOT NULL,
  adversario     VARCHAR(100) NULL,
  competicao     VARCHAR(100) NULL,
  local          VARCHAR(100) NULL,
  em_casa        BOOLEAN NOT NULL DEFAULT TRUE,
  golos_marcados TINYINT UNSIGNED NOT NULL DEFAULT 0,
  golos_sofridos TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_jogo_sessao (sessao_id),
  CONSTRAINT fk_jogo_sessao FOREIGN KEY (sessao_id)
    REFERENCES sessao (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE tipo_evento (
  id   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(50) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tipo_evento_nome (nome)
) ENGINE=InnoDB;

CREATE TABLE evento_jogo (
  id                        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  jogo_id                   INT UNSIGNED NOT NULL,
  tipo_evento_id            INT UNSIGNED NOT NULL,
  utilizador_id             INT UNSIGNED NULL COMMENT 'Jogador principal',
  utilizador_relacionado_id INT UNSIGNED NULL COMMENT 'Ex.: quem assistiu ou quem saiu',
  minuto                    SMALLINT UNSIGNED NOT NULL,
  segundo                   TINYINT UNSIGNED NULL,
  parte                     ENUM('1a_parte','2a_parte','prolongamento') NOT NULL DEFAULT '1a_parte',
  `timestamp`               DATETIME(3) NULL COMMENT 'Liga o evento às amostras',
  PRIMARY KEY (id),
  KEY idx_evento_jogo (jogo_id, minuto),
  KEY idx_evento_utilizador (utilizador_id),
  CONSTRAINT fk_evento_jogo FOREIGN KEY (jogo_id)
    REFERENCES jogo (id) ON DELETE CASCADE,
  CONSTRAINT fk_evento_tipo FOREIGN KEY (tipo_evento_id)
    REFERENCES tipo_evento (id),
  CONSTRAINT fk_evento_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE SET NULL,
  CONSTRAINT fk_evento_relacionado FOREIGN KEY (utilizador_relacionado_id)
    REFERENCES utilizador (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE alerta_configuracao (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  equipa_id     INT UNSIGNED NULL,
  utilizador_id INT UNSIGNED NULL,
  metrica       ENUM('fc','spo2','velocidade','bateria') NOT NULL,
  operador      ENUM('maior_que','menor_que') NOT NULL,
  valor_limite  DECIMAL(6,2) NOT NULL,
  ativo         BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id),
  KEY idx_ac_equipa (equipa_id),
  KEY idx_ac_utilizador (utilizador_id),
  CONSTRAINT fk_ac_equipa FOREIGN KEY (equipa_id)
    REFERENCES equipa (id) ON DELETE CASCADE,
  CONSTRAINT fk_ac_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE,
  CONSTRAINT ck_ac_alvo CHECK (
    (equipa_id IS NOT NULL AND utilizador_id IS NULL)
    OR (equipa_id IS NULL AND utilizador_id IS NOT NULL)
  )
) ENGINE=InnoDB;

CREATE TABLE alerta (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  configuracao_id INT UNSIGNED NOT NULL,
  sessao_id       INT UNSIGNED NOT NULL,
  utilizador_id   INT UNSIGNED NOT NULL,
  valor_medido    DECIMAL(6,2) NOT NULL,
  `timestamp`     DATETIME(3) NOT NULL,
  lido            BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (id),
  KEY idx_alerta_sessao (sessao_id, `timestamp`),
  KEY idx_alerta_utilizador (utilizador_id),
  CONSTRAINT fk_alerta_config FOREIGN KEY (configuracao_id)
    REFERENCES alerta_configuracao (id) ON DELETE CASCADE,
  CONSTRAINT fk_alerta_sessao FOREIGN KEY (sessao_id)
    REFERENCES sessao (id) ON DELETE CASCADE,
  CONSTRAINT fk_alerta_utilizador FOREIGN KEY (utilizador_id)
    REFERENCES utilizador (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- DADOS INICIAIS
-- ============================================================

INSERT INTO tipo_evento (nome) VALUES
  ('golo'),
  ('assistencia'),
  ('cartao_amarelo'),
  ('cartao_vermelho'),
  ('substituicao'),
  ('falta'),
  ('remate'),
  ('penalti');
