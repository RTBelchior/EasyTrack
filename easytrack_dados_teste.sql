-- ============================================================
-- EasyTrack - Dados ficticios para testar a API
-- Compatibilidade: esquema MySQL 8.0.16+
-- IMPORTANTE: executar apenas numa base de dados vazia.
-- Nao cria nem altera tabelas; apenas insere dados.
-- ============================================================

USE easytrack;

START TRANSACTION;

-- ------------------------------------------------------------
-- 1. UTILIZADORES
-- IDs fixos para facilitar os testes no Postman.
-- Passwords ficticias: nao permitem autenticar numa aplicacao real.
-- ------------------------------------------------------------
INSERT INTO utilizador
(id, nome, email, password_hash, data_nascimento, sexo, altura_cm, peso_kg, fc_max)
VALUES
(1, 'Tiago Martins', 'tiago.martins@example.com', 'hash_teste_nao_utilizar', '2001-04-12', 'M', 178, 72.50, 199),
(2, 'Joao Silva', 'joao.silva@example.com', 'hash_teste_nao_utilizar', '2002-09-23', 'M', 182, 78.00, 198),
(3, 'Miguel Costa', 'miguel.costa@example.com', 'hash_teste_nao_utilizar', '2000-01-08', 'M', 175, 69.00, 200),
(4, 'Ines Ferreira', 'ines.ferreira@example.com', 'hash_teste_nao_utilizar', '2003-06-17', 'F', 168, 60.00, 197),
(5, 'Beatriz Santos', 'beatriz.santos@example.com', 'hash_teste_nao_utilizar', '2001-11-02', 'F', 170, 63.50, 199),
(6, 'Pedro Rodrigues', 'pedro.rodrigues@example.com', 'hash_teste_nao_utilizar', '1985-03-15', 'M', 180, 82.00, 185);

-- ------------------------------------------------------------
-- 2. CLUBES E EQUIPAS
-- ------------------------------------------------------------
INSERT INTO clube (id, nome, logo_url, pais, cidade)
VALUES
(1, 'EasyTrack Lisboa FC', NULL, 'Portugal', 'Lisboa'),
(2, 'Atlético de Sintra', NULL, 'Portugal', 'Sintra');

INSERT INTO equipa (id, clube_id, nome, escalao, modalidade)
VALUES
(1, 1, 'EasyTrack Séniores', 'seniores', 'futebol'),
(2, 1, 'EasyTrack Sub-19', 'sub-19', 'futebol'),
(3, 2, 'Atlético Séniores', 'seniores', 'futebol');

INSERT INTO membro_clube (id, utilizador_id, clube_id, papel, ativo)
VALUES
(1, 6, 1, 'treinador', TRUE),
(2, 1, 1, 'jogador', TRUE),
(3, 2, 1, 'jogador', TRUE),
(4, 3, 1, 'jogador', TRUE),
(5, 4, 2, 'jogador', TRUE),
(6, 5, 2, 'jogador', TRUE),
(7, 6, 2, 'staff_medico', TRUE);

INSERT INTO equipa_jogador
(id, equipa_id, utilizador_id, numero_camisola, posicao, data_entrada, data_saida)
VALUES
(1, 1, 1, 10, 'Avançado', '2025-08-01', NULL),
(2, 1, 2, 7, 'Extremo', '2025-08-01', NULL),
(3, 1, 3, 4, 'Defesa', '2025-08-01', NULL),
(4, 3, 4, 9, 'Avançada', '2025-08-01', NULL),
(5, 3, 5, 11, 'Médio', '2025-08-01', NULL);

-- ------------------------------------------------------------
-- 3. DISPOSITIVOS, ATRIBUICOES E CONSOLAS
-- ------------------------------------------------------------
INSERT INTO dispositivo
(id, numero_serie, mac_ble, endereco_zigbee, versao_firmware, clube_id, estado)
VALUES
(1, 'ET-PULSE-001', 'A0:B1:C2:D3:E4:01', '00:01', '1.0.0', 1, 'ativo'),
(2, 'ET-PULSE-002', 'A0:B1:C2:D3:E4:02', '00:02', '1.0.0', 1, 'ativo'),
(3, 'ET-PULSE-003', 'A0:B1:C2:D3:E4:03', '00:03', '1.0.0', 1, 'ativo'),
(4, 'ET-PULSE-004', 'A0:B1:C2:D3:E4:04', '00:04', '1.0.0', 2, 'ativo'),
(5, 'ET-PULSE-005', 'A0:B1:C2:D3:E4:05', '00:05', '1.0.0', 2, 'ativo');

INSERT INTO atribuicao_dispositivo
(id, dispositivo_id, utilizador_id, data_inicio, data_fim)
VALUES
(1, 1, 1, DATE_SUB(NOW(), INTERVAL 30 DAY), NULL),
(2, 2, 2, DATE_SUB(NOW(), INTERVAL 30 DAY), NULL),
(3, 3, 3, DATE_SUB(NOW(), INTERVAL 30 DAY), NULL),
(4, 4, 4, DATE_SUB(NOW(), INTERVAL 30 DAY), NULL),
(5, 5, 5, DATE_SUB(NOW(), INTERVAL 30 DAY), NULL);

INSERT INTO consola (id, clube_id, numero_serie, nome, ultima_comunicacao)
VALUES
(1, 1, 'ET-GATEWAY-001', 'Consola EasyTrack Lisboa', NOW()),
(2, 2, 'ET-GATEWAY-002', 'Consola Atlético Sintra', NOW());

-- ------------------------------------------------------------
-- 4. SESSOES
-- Sessao 1 e pessoal e usa utilizador_id=1 (teste Postman inicial).
-- Sessoes 2, 3 e 5 sao de equipa (treino/jogo).
-- ------------------------------------------------------------
INSERT INTO sessao
(id, tipo, utilizador_id, equipa_id, consola_id, inicio, fim, notas)
VALUES
(1, 'pessoal', 1, NULL, NULL, DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_ADD(DATE_SUB(NOW(), INTERVAL 3 DAY), INTERVAL 60 SECOND), 'Sessao pessoal de teste do atleta Tiago.'),
(2, 'treino', NULL, 1, 1, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_ADD(DATE_SUB(NOW(), INTERVAL 2 DAY), INTERVAL 60 SECOND), 'Treino coletivo de teste.'),
(3, 'jogo', NULL, 1, 1, DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_ADD(DATE_SUB(NOW(), INTERVAL 1 DAY), INTERVAL 90 MINUTE), 'Jogo amigavel de teste.'),
(4, 'pessoal', 2, NULL, NULL, DATE_SUB(NOW(), INTERVAL 60 SECOND), NOW(), 'Sessao pessoal de teste do atleta Joao.'),
(5, 'treino', NULL, 3, 2, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_ADD(DATE_SUB(NOW(), INTERVAL 6 HOUR), INTERVAL 60 SECOND), 'Treino coletivo do Atletico.');

INSERT INTO sessao_participante
(id, sessao_id, utilizador_id, dispositivo_id, titular, minuto_entrada, minuto_saida)
VALUES
(1, 1, 1, 1, TRUE, 0, 1),
(2, 2, 1, 1, TRUE, 0, 1),
(3, 2, 2, 2, TRUE, 0, 1),
(4, 2, 3, 3, TRUE, 0, 1),
(5, 3, 1, 1, TRUE, 0, 1),
(6, 3, 2, 2, TRUE, 0, 90),
(7, 3, 3, 3, TRUE, 0, 90),
(8, 4, 2, 2, TRUE, 0, 1),
(9, 5, 4, 4, TRUE, 0, 1),
(10, 5, 5, 5, TRUE, 0, 1);

-- ------------------------------------------------------------
-- 5. JOGO E TIPOS/EVENTOS
-- Os tipos de evento ja podem existir por causa do SQL original.
-- INSERT IGNORE evita duplicar os nomes.
-- ------------------------------------------------------------
INSERT IGNORE INTO tipo_evento (nome) VALUES
('golo'),
('assistencia'),
('cartao_amarelo'),
('cartao_vermelho'),
('substituicao'),
('falta'),
('remate'),
('penalti');

INSERT INTO jogo
(id, sessao_id, adversario, competicao, local, em_casa, golos_marcados, golos_sofridos)
VALUES
(1, 3, 'Racing Lisboa', 'Jogo amigável', 'Campo Municipal de Lisboa', TRUE, 2, 1);

INSERT INTO evento_jogo
(id, jogo_id, tipo_evento_id, utilizador_id, utilizador_relacionado_id, minuto, segundo, parte, `timestamp`)
SELECT 1, 1, id, 1, 2, 15, 20, '1a_parte', DATE_ADD(DATE_SUB(NOW(3), INTERVAL 1 DAY), INTERVAL 15 MINUTE)
FROM tipo_evento WHERE nome = 'golo';

INSERT INTO evento_jogo
(id, jogo_id, tipo_evento_id, utilizador_id, utilizador_relacionado_id, minuto, segundo, parte, `timestamp`)
SELECT 2, 1, id, 2, 1, 15, 10, '1a_parte', DATE_ADD(DATE_SUB(NOW(3), INTERVAL 1 DAY), INTERVAL 15 MINUTE)
FROM tipo_evento WHERE nome = 'assistencia';

INSERT INTO evento_jogo
(id, jogo_id, tipo_evento_id, utilizador_id, utilizador_relacionado_id, minuto, segundo, parte, `timestamp`)
SELECT 3, 1, id, 3, NULL, 38, 0, '1a_parte', DATE_ADD(DATE_SUB(NOW(3), INTERVAL 1 DAY), INTERVAL 38 MINUTE)
FROM tipo_evento WHERE nome = 'cartao_amarelo';

INSERT INTO evento_jogo
(id, jogo_id, tipo_evento_id, utilizador_id, utilizador_relacionado_id, minuto, segundo, parte, `timestamp`)
SELECT 4, 1, id, 2, NULL, 62, 15, '2a_parte', DATE_ADD(DATE_SUB(NOW(3), INTERVAL 1 DAY), INTERVAL 62 MINUTE)
FROM tipo_evento WHERE nome = 'remate';

INSERT INTO evento_jogo
(id, jogo_id, tipo_evento_id, utilizador_id, utilizador_relacionado_id, minuto, segundo, parte, `timestamp`)
SELECT 5, 1, id, 1, NULL, 75, 0, '2a_parte', DATE_ADD(DATE_SUB(NOW(3), INTERVAL 1 DAY), INTERVAL 75 MINUTE)
FROM tipo_evento WHERE nome = 'golo';

-- ------------------------------------------------------------
-- 6. AMOSTRAS
-- Cria 60 amostras por cada um dos 10 participantes/sessoes (600 amostras).
-- Inclui FC, SpO2, velocidade, localizacao, qualidade e bateria.
-- ------------------------------------------------------------
INSERT INTO amostra
(sessao_id, utilizador_id, dispositivo_id, `timestamp`, fc_bpm, spo2,
 velocidade_kmh, latitude, longitude, qualidade_sinal, bateria_pct)
WITH RECURSIVE sequencia AS (
    SELECT 0 AS n
    UNION ALL
    SELECT n + 1 FROM sequencia WHERE n < 59
), alvos AS (
    SELECT 1 AS sessao_id, 1 AS utilizador_id, 1 AS dispositivo_id, 259200 AS segundos_atras, 82 AS fc_base, 4.50 AS vel_base
    UNION ALL SELECT 2, 1, 1, 172800, 105, 6.00
    UNION ALL SELECT 2, 2, 2, 172800, 112, 6.50
    UNION ALL SELECT 2, 3, 3, 172800, 98, 5.80
    UNION ALL SELECT 3, 1, 1, 86400, 145, 8.00
    UNION ALL SELECT 3, 2, 2, 86400, 152, 8.50
    UNION ALL SELECT 3, 3, 3, 86400, 138, 7.80
    UNION ALL SELECT 4, 2, 2, 60, 78, 3.50
    UNION ALL SELECT 5, 4, 4, 21600, 118, 6.20
    UNION ALL SELECT 5, 5, 5, 21600, 125, 6.70
)
SELECT
    a.sessao_id,
    a.utilizador_id,
    a.dispositivo_id,
    DATE_ADD(DATE_SUB(NOW(3), INTERVAL a.segundos_atras SECOND), INTERVAL s.n SECOND),
    a.fc_base + MOD(s.n * 3 + a.utilizador_id * 5, 31),
    96 + MOD(s.n + a.utilizador_id, 4),
    ROUND(a.vel_base + MOD(s.n * 7, 20) / 10, 2),
    ROUND(38.722300 + a.utilizador_id * 0.000100 + s.n * 0.000001, 6),
    ROUND(-9.139300 + a.utilizador_id * 0.000100 + s.n * 0.000001, 6),
    85 + MOD(s.n, 16),
    GREATEST(50, 98 - FLOOR(s.n / 3))
FROM alvos a
CROSS JOIN sequencia s;

-- ------------------------------------------------------------
-- 7. RESUMOS DAS SESSOES
-- ------------------------------------------------------------
INSERT INTO resumo_sessao
(id, sessao_id, utilizador_id, fc_media, fc_max, fc_min, spo2_media,
 spo2_min, velocidade_max, velocidade_media, distancia_m,
 tempo_zona_1, tempo_zona_2, tempo_zona_3, tempo_zona_4, tempo_zona_5)
VALUES
(1, 1, 1, 97, 112, 82, 97, 96, 6.40, 5.40, 90, 20, 25, 15, 0, 0),
(2, 2, 1, 120, 145, 105, 97, 96, 7.90, 6.90, 115, 5, 15, 30, 10, 0),
(3, 2, 2, 127, 155, 112, 97, 96, 8.40, 7.40, 123, 0, 15, 30, 15, 0),
(4, 2, 3, 113, 141, 98, 97, 96, 7.70, 6.70, 112, 10, 20, 25, 5, 0),
(5, 3, 1, 160, 185, 97, 97, 96, 9.90, 8.90, 148, 0, 5, 20, 30, 5),
(6, 3, 2, 167, 193, 98, 97, 96, 10.40, 9.40, 157, 0, 0, 20, 30, 10),
(7, 3, 3, 153, 179, 96, 97, 96, 9.70, 8.70, 145, 0, 10, 25, 25, 0),
(8, 4, 2, 93, 108, 78, 97, 96, 5.40, 4.40, 73, 25, 20, 15, 0, 0),
(9, 5, 4, 133, 161, 118, 97, 96, 8.30, 7.30, 122, 0, 15, 30, 15, 0),
(10, 5, 5, 140, 168, 125, 97, 96, 8.80, 7.80, 130, 0, 10, 30, 20, 0);

-- ------------------------------------------------------------
-- 8. CONFIGURACOES DE ALERTA E ALERTAS DE EXEMPLO
-- ------------------------------------------------------------
INSERT INTO alerta_configuracao
(id, equipa_id, utilizador_id, metrica, operador, valor_limite, ativo)
VALUES
(1, NULL, 1, 'fc', 'maior_que', 180.00, TRUE),
(2, 1, NULL, 'spo2', 'menor_que', 92.00, TRUE),
(3, NULL, 2, 'bateria', 'menor_que', 20.00, TRUE),
(4, 3, NULL, 'velocidade', 'maior_que', 25.00, TRUE);

INSERT INTO alerta
(id, configuracao_id, sessao_id, utilizador_id, valor_medido, `timestamp`, lido)
VALUES
(1, 1, 3, 1, 184.00, DATE_ADD(DATE_SUB(NOW(3), INTERVAL 1 DAY), INTERVAL 42 MINUTE), FALSE),
(2, 2, 3, 2, 89.00, DATE_ADD(DATE_SUB(NOW(3), INTERVAL 1 DAY), INTERVAL 48 MINUTE), FALSE),
(3, 3, 4, 2, 18.00, DATE_SUB(NOW(3), INTERVAL 30 SECOND), TRUE);

COMMIT;

-- ------------------------------------------------------------
-- 9. CONSULTAS DE CONFIRMACAO
-- ------------------------------------------------------------
SELECT 'utilizador' AS tabela, COUNT(*) AS registos FROM utilizador
UNION ALL SELECT 'clube', COUNT(*) FROM clube
UNION ALL SELECT 'equipa', COUNT(*) FROM equipa
UNION ALL SELECT 'membro_clube', COUNT(*) FROM membro_clube
UNION ALL SELECT 'equipa_jogador', COUNT(*) FROM equipa_jogador
UNION ALL SELECT 'dispositivo', COUNT(*) FROM dispositivo
UNION ALL SELECT 'atribuicao_dispositivo', COUNT(*) FROM atribuicao_dispositivo
UNION ALL SELECT 'consola', COUNT(*) FROM consola
UNION ALL SELECT 'sessao', COUNT(*) FROM sessao
UNION ALL SELECT 'sessao_participante', COUNT(*) FROM sessao_participante
UNION ALL SELECT 'amostra', COUNT(*) FROM amostra
UNION ALL SELECT 'resumo_sessao', COUNT(*) FROM resumo_sessao
UNION ALL SELECT 'jogo', COUNT(*) FROM jogo
UNION ALL SELECT 'tipo_evento', COUNT(*) FROM tipo_evento
UNION ALL SELECT 'evento_jogo', COUNT(*) FROM evento_jogo
UNION ALL SELECT 'alerta_configuracao', COUNT(*) FROM alerta_configuracao
UNION ALL SELECT 'alerta', COUNT(*) FROM alerta;

-- Teste rapido: deve devolver uma amostra para sessao=1, utilizador=1.
SELECT * FROM amostra
WHERE sessao_id = 1 AND utilizador_id = 1
ORDER BY `timestamp` DESC
LIMIT 5;
