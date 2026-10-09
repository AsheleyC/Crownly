-- --------------------------------------------------------
-- Servidor:                     127.0.0.1
-- Versão do servidor:           12.0.2-MariaDB - mariadb.org binary distribution
-- OS do Servidor:               Win64
-- HeidiSQL Versão:              12.11.0.7065
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;


-- Copiando estrutura do banco de dados para crownly
DROP DATABASE IF EXISTS `crownly`;
CREATE DATABASE IF NOT EXISTS `crownly` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */;
USE `crownly`;

-- Copiando estrutura para tabela crownly.anotacoes
DROP TABLE IF EXISTS `anotacoes`;
CREATE TABLE IF NOT EXISTS `anotacoes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `livro_id` int(11) NOT NULL,
  `pagina` int(11) DEFAULT NULL,
  `tipo` varchar(30) DEFAULT 'nota',
  `texto` text NOT NULL,
  `spoiler` tinyint(1) DEFAULT 0,
  `favorita` tinyint(1) DEFAULT 0,
  `criada_em` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_anotacao_usuario` (`usuario_id`),
  KEY `fk_anotacao_livro` (`livro_id`),
  CONSTRAINT `fk_anotacao_livro` FOREIGN KEY (`livro_id`) REFERENCES `livros` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_anotacao_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.anotacoes: ~1 rows (aproximadamente)
DELETE FROM `anotacoes`;
INSERT INTO `anotacoes` (`id`, `usuario_id`, `livro_id`, `pagina`, `tipo`, `texto`, `spoiler`, `favorita`, `criada_em`) VALUES
	(1, 2, 2, NULL, 'trecho', '"jdkensksna"', 0, 0, '2026-10-07 22:45:48');

-- Copiando estrutura para tabela crownly.biblioteca
DROP TABLE IF EXISTS `biblioteca`;
CREATE TABLE IF NOT EXISTS `biblioteca` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `livro_id` int(11) NOT NULL,
  `status` varchar(30) DEFAULT 'quero_ler',
  `pagina_atual` int(11) DEFAULT 0,
  `favorito` tinyint(1) DEFAULT 0,
  `nota` decimal(2,1) DEFAULT NULL,
  `formato` varchar(30) DEFAULT NULL,
  `data_inicio` date DEFAULT NULL,
  `data_fim` date DEFAULT NULL,
  `criado_em` timestamp NULL DEFAULT current_timestamp(),
  `atualizado_em` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `capitulo_atual` int(11) DEFAULT 0,
  `capa_personalizada_url` varchar(1000) DEFAULT NULL,
  `lombada_personalizada_url` varchar(1000) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `usuario_id` (`usuario_id`,`livro_id`),
  KEY `fk_biblioteca_livro` (`livro_id`),
  CONSTRAINT `fk_biblioteca_livro` FOREIGN KEY (`livro_id`) REFERENCES `livros` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_biblioteca_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.biblioteca: ~1 rows (aproximadamente)
DELETE FROM `biblioteca`;
INSERT INTO `biblioteca` (`id`, `usuario_id`, `livro_id`, `status`, `pagina_atual`, `favorito`, `nota`, `formato`, `data_inicio`, `data_fim`, `criado_em`, `atualizado_em`, `capitulo_atual`, `capa_personalizada_url`, `lombada_personalizada_url`) VALUES
	(2, 2, 2, 'quero_ler', 0, 0, NULL, 'fisico', NULL, NULL, '2026-10-03 23:46:55', '2026-10-07 23:02:49', 0, NULL, NULL);

-- Copiando estrutura para tabela crownly.conquistas
DROP TABLE IF EXISTS `conquistas`;
CREATE TABLE IF NOT EXISTS `conquistas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `codigo` varchar(50) NOT NULL,
  `nome` varchar(100) NOT NULL,
  `descricao` varchar(255) NOT NULL,
  `icone` varchar(100) DEFAULT NULL,
  `categoria` varchar(50) DEFAULT NULL,
  `criterio` varchar(40) DEFAULT NULL,
  `nivel` int(11) DEFAULT 1,
  `meta` int(11) DEFAULT 1,
  `recompensa_tokens` int(11) NOT NULL DEFAULT 0,
  `ordem` int(11) NOT NULL DEFAULT 0,
  `ativa` tinyint(1) NOT NULL DEFAULT 0,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp(),
  `atualizado_em` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `codigo` (`codigo`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.conquistas: ~17 rows (aproximadamente)
DELETE FROM `conquistas`;
INSERT INTO `conquistas` (`id`, `codigo`, `nome`, `descricao`, `icone`, `categoria`, `criterio`, `nivel`, `meta`, `recompensa_tokens`, `ordem`, `ativa`, `criado_em`, `atualizado_em`) VALUES
	(1, 'PRIMEIRA_COROA', 'Primeira Coroa', 'Finalize seu primeiro livro.', NULL, 'livros', NULL, 1, 1, 0, 0, 0, '2026-10-07 22:13:03', '2026-10-07 22:13:03'),
	(2, 'SEMANA_DOURADA', 'Semana Dourada', 'Leia durante 7 dias consecutivos.', NULL, 'ofensiva', NULL, 1, 7, 0, 0, 0, '2026-10-07 22:13:03', '2026-10-07 22:13:03'),
	(3, 'LEITOR_REAL', 'Leitor Real', 'Finalize 10 livros.', NULL, 'livros', NULL, 2, 10, 0, 0, 0, '2026-10-07 22:13:03', '2026-10-07 22:13:03'),
	(4, 'MESTRE_DAS_PAGINAS', 'Mestre das Páginas', 'Leia 10000 páginas.', NULL, 'paginas', NULL, 3, 10000, 0, 0, 0, '2026-10-07 22:13:03', '2026-10-07 22:13:03'),
	(5, 'MARATONA_REAL', 'Maratona Real', 'Leia durante pelo menos 3 horas em um único dia.', NULL, 'tempo', NULL, 2, 180, 0, 0, 0, '2026-10-07 22:13:03', '2026-10-07 22:13:03'),
	(6, 'primeiros_passos', 'Primeiros passos', 'Finalize sua primeira sessão de leitura.', 'sparkles-outline', 'inicio', 'total_sessoes', 1, 1, 10, 1, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(7, 'criando_habito', 'Criando hábito', 'Finalize 10 sessões de leitura.', 'repeat-outline', 'sessoes', 'total_sessoes', 1, 10, 30, 2, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(8, 'leitor_frequente', 'Leitor frequente', 'Finalize 25 sessões de leitura.', 'reader-outline', 'sessoes', 'total_sessoes', 1, 25, 60, 3, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(9, 'virando_paginas', 'Virando páginas', 'Leia um total de 100 páginas.', 'reader-outline', 'paginas', 'paginas_lidas', 1, 100, 25, 4, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(10, 'mil_paginas', 'Mil páginas', 'Leia um total de 1.000 páginas.', 'library-outline', 'paginas', 'paginas_lidas', 1, 1000, 100, 5, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(11, 'sete_dias', 'Sete dias de leitura', 'Leia em 7 dias diferentes.', 'calendar-outline', 'consistencia', 'dias_ativos', 1, 7, 40, 6, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(12, 'em_chamas', 'Em chamas', 'Mantenha uma sequência de 3 dias.', 'flame-outline', 'consistencia', 'melhor_ofensiva', 1, 3, 25, 7, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(13, 'semana_em_chamas', 'Uma semana em chamas', 'Mantenha uma sequência de 7 dias.', 'flame', 'consistencia', 'melhor_ofensiva', 1, 7, 75, 8, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(14, 'primeiro_livro', 'Primeiro livro', 'Conclua seu primeiro livro.', 'book-outline', 'livros', 'livros_concluidos', 1, 1, 50, 9, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(15, 'colecionador', 'Colecionador', 'Conclua 5 livros.', 'bookmarks-outline', 'livros', 'livros_concluidos', 1, 5, 150, 10, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(16, 'foco_total', 'Foco total', 'Complete uma sessão de pelo menos 60 minutos.', 'timer-outline', 'tempo', 'max_sessao_minutos', 1, 60, 75, 11, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26'),
	(17, 'dez_horas', 'Dez horas entre páginas', 'Acumule 10 horas de leitura.', 'time-outline', 'tempo', 'tempo_total_minutos', 1, 600, 100, 12, 1, '2026-10-07 22:13:26', '2026-10-07 22:13:26');

-- Copiando estrutura para tabela crownly.estantes
DROP TABLE IF EXISTS `estantes`;
CREATE TABLE IF NOT EXISTS `estantes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `nome` varchar(100) NOT NULL,
  `descricao` varchar(255) DEFAULT NULL,
  `modo_visualizacao` varchar(20) DEFAULT 'capa',
  `ordem` int(11) DEFAULT 0,
  `criada_em` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_estante_usuario` (`usuario_id`),
  CONSTRAINT `fk_estante_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.estantes: ~0 rows (aproximadamente)
DELETE FROM `estantes`;

-- Copiando estrutura para tabela crownly.estante_livros
DROP TABLE IF EXISTS `estante_livros`;
CREATE TABLE IF NOT EXISTS `estante_livros` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `estante_id` int(11) NOT NULL,
  `livro_id` int(11) NOT NULL,
  `adicionado_em` timestamp NULL DEFAULT current_timestamp(),
  `visualizacao` varchar(20) DEFAULT 'capa',
  `ordem` int(11) DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `estante_id` (`estante_id`,`livro_id`),
  KEY `fk_estante_livro_livro` (`livro_id`),
  CONSTRAINT `fk_estante_livro_estante` FOREIGN KEY (`estante_id`) REFERENCES `estantes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_estante_livro_livro` FOREIGN KEY (`livro_id`) REFERENCES `livros` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.estante_livros: ~0 rows (aproximadamente)
DELETE FROM `estante_livros`;

-- Copiando estrutura para tabela crownly.livros
DROP TABLE IF EXISTS `livros`;
CREATE TABLE IF NOT EXISTS `livros` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `titulo` varchar(200) NOT NULL,
  `titulo_original` varchar(255) DEFAULT NULL,
  `autor` varchar(150) DEFAULT NULL,
  `capa_url` text DEFAULT NULL,
  `lombada_url` varchar(1000) DEFAULT NULL,
  `total_paginas` int(11) DEFAULT NULL,
  `genero` varchar(100) DEFAULT NULL,
  `descricao` text DEFAULT NULL,
  `isbn` varchar(20) DEFAULT NULL,
  `criado_em` timestamp NULL DEFAULT current_timestamp(),
  `editora` varchar(150) DEFAULT NULL,
  `ano_publicacao` int(11) DEFAULT NULL,
  `idioma` varchar(50) DEFAULT NULL,
  `origem` varchar(20) DEFAULT 'manual',
  `isbn_10` varchar(10) DEFAULT NULL,
  `isbn_13` varchar(13) DEFAULT NULL,
  `total_capitulos` int(11) DEFAULT NULL,
  `google_books_id` varchar(100) DEFAULT NULL,
  `open_library_id` varchar(50) DEFAULT NULL,
  `capa_fonte` varchar(30) DEFAULT NULL,
  `dados_atualizados_em` datetime DEFAULT NULL,
  `open_library_work_id` varchar(50) DEFAULT NULL,
  `open_library_edition_id` varchar(50) DEFAULT NULL,
  `capa_status` varchar(20) NOT NULL DEFAULT 'pendente',
  `dados_fonte` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_livros_isbn` (`isbn`),
  UNIQUE KEY `uq_livros_google_books_id` (`google_books_id`),
  UNIQUE KEY `uq_livros_open_library_edition_id` (`open_library_edition_id`),
  UNIQUE KEY `uq_livros_isbn13` (`isbn_13`),
  KEY `idx_livros_isbn10` (`isbn_10`),
  KEY `idx_livros_isbn13` (`isbn_13`),
  KEY `idx_livros_open_library_edition` (`open_library_edition_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.livros: ~3 rows (aproximadamente)
DELETE FROM `livros`;
INSERT INTO `livros` (`id`, `titulo`, `titulo_original`, `autor`, `capa_url`, `lombada_url`, `total_paginas`, `genero`, `descricao`, `isbn`, `criado_em`, `editora`, `ano_publicacao`, `idioma`, `origem`, `isbn_10`, `isbn_13`, `total_capitulos`, `google_books_id`, `open_library_id`, `capa_fonte`, `dados_atualizados_em`, `open_library_work_id`, `open_library_edition_id`, `capa_status`, `dados_fonte`) VALUES
	(1, 'O Príncipe Cruel', 'The Cruel Prince', 'Holly Black', 'https://covers.openlibrary.org/b/id/8361789-L.jpg?default=false', NULL, 370, 'Fairies--Fiction.', '**GUARD YOUR MORTAL HEART.**\r\n\r\nJUDE WAS SEVEN WHEN HER PARENTS were murdered and she and her two sisters were stolen away to live in the treacherous High Court of Faerie. Ten years later, Jude wants nothing more than to belong there, despite her mortality. But many of the fey despise humans. Especially Prince Cardan, the youngest and wickedest son of the High King.\r\n\r\nTo win a place at the Court, she must defy him--and face the consequences.\r\n\r\nAs Jude becomes more deeply embroiled in palace intrigues and deceptions, she discovers her own capacity for tricker and bloodshed. But as betrayal threatens to drown the Courts of Faerie in violence, Jude will need to risk her life in a dangerous alliance to save her sisters, and Faerie itself.\r\n\r\nFrom #1 *New York Times* bestselling author Holly Black comes the first book in a stunning new trilogy filled with twists and enchantment, as one girl learns the meaning of true power when she finds herself caught in a web of royal faerie intrigue.\r\n\r\nThis description comes from the publisher. *The Cruel Prince* is the first book of the Folk of the Air trilogy.', '9780316310277', '2026-10-03 01:45:58', 'Little, Brown Books for Young Readers', 2018, NULL, 'open_library', NULL, '9780316310277', NULL, NULL, NULL, 'open_library', '2026-10-02 22:45:58', 'OL17850410W', 'OL26694821M', 'encontrada', 'open_library'),
	(2, 'Pequenos deuses', 'Small Gods', 'Terry Pratchett, Ray Friesen', 'https://covers.openlibrary.org/b/id/15064622-M.jpg?default=false', 'http://192.168.200.158:3000/uploads/livros/usuario-2-livro-2-lombada-1791074056036.png', 308, 'Discworld (Imaginary place)', 'Em Pequenos Deuses, Terry Pratchett faz uso de seu ácido humor para desenvolver uma crítica mordaz à religião institucionalizada. Religião é um assunto controverso em Discworld. Todo mundo tem sua própria opinião e até seus próprios deuses, que podem ser de todas as formas e tamanhos. Nesse ambiente tão competitivo, as divindades precisam marcar presença. No Discworld - mundo palco de suas dezenas de histórias de sucesso -, o deus Om percebe, ao tentar se manifestar na Terra, que ficou preso no corpo de uma pequena tartaruga.\r\n\r\nPrecisará, então, contar com o auxílio do noviço Brutha para descobrir como recobrar seu poder - e a crença que lhe dá vida - ao mesmo tempo em que grandes figurões planejam uma guerra santa. Pratchett, nesta sátira em seu mundo fantástico, volta a fazer o que faz de melhor: usa a fantasia e o humor para falar da realidade. \r\n\r\n \r\n\r\n“Esta sátira sobre a religião institucionalizada e corrompida sugere, com um humor ágil e intrigante, que o poder dos deuses talvez seja proporcional à crença de seus seguidores.” – The Independent\r\n\r\n“A inventividade espetacular de Terry Pratche faz da série Discworld um prazer incessante na ficção moderna.” – Mail on Sunday', '9788528616965', '2026-10-03 23:46:55', 'Bertrand Brasil', 2015, 'pt', 'open_library', NULL, '9788528616965', NULL, NULL, NULL, 'open_library_edition_cover_id', '2026-10-03 21:59:24', 'OL453697W', 'OL59042951M', 'encontrada', 'brasil_api:cbl+open_library'),
	(3, 'A longa viagem a um pequeno planeta hostil', 'The Long Way to a Small, Angry Planet', 'Becky Chambers', 'https://covers.openlibrary.org/b/id/9363549-L.jpg?default=false', NULL, 352, 'Literatura americana', 'When Rosemary Harper joins the crew of the Wayfarer, she isn\'t expecting much. The Wayfarer, a patched-up ship that\'s seen better days, offers her everything she could possibly want: a small, quiet spot to call home for a while, adventure in far-off corners of the galaxy, and distance from her troubled past.\r\nBut Rosemary gets more than she bargained for with the Wayfarer. The crew is a mishmash of species and personalities, from Sissix, the friendly reptilian pilot, to Kizzy and Jenks, the constantly sparring engineers who keep the ship running. Life on board is chaotic, but more or less peaceful - exactly what Rosemary wants.\r\nUntil the crew are offered the job of a lifetime: the chance to build a hyperspace tunnel to a distant planet.', '9788594540508', '2026-10-04 13:19:25', 'Darkside Books', 2017, 'pt', 'open_library', '8594540507', '9788594540508', NULL, NULL, NULL, 'open_library_edition_cover_id', '2026-10-04 10:19:25', 'OL17716925W', 'OL27975108M', 'encontrada', 'brasil_api:cbl+open_library');

-- Copiando estrutura para tabela crownly.metas
DROP TABLE IF EXISTS `metas`;
CREATE TABLE IF NOT EXISTS `metas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `unidade` varchar(30) NOT NULL,
  `periodicidade` varchar(30) NOT NULL,
  `valor_meta` int(11) NOT NULL,
  `data_inicio` date DEFAULT NULL,
  `data_fim` date DEFAULT NULL,
  `ativa` tinyint(1) DEFAULT 1,
  `criada_em` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_meta_usuario` (`usuario_id`),
  CONSTRAINT `fk_meta_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.metas: ~0 rows (aproximadamente)
DELETE FROM `metas`;

-- Copiando estrutura para tabela crownly.movimentos_tokens
DROP TABLE IF EXISTS `movimentos_tokens`;
CREATE TABLE IF NOT EXISTS `movimentos_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `tipo` varchar(20) NOT NULL,
  `quantidade` int(11) NOT NULL,
  `origem` varchar(40) NOT NULL,
  `referencia_id` int(11) DEFAULT NULL,
  `descricao` varchar(150) DEFAULT NULL,
  `criado_em` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_movimento_origem` (`usuario_id`,`origem`,`referencia_id`),
  KEY `fk_movimentos_tokens_usuario` (`usuario_id`),
  CONSTRAINT `fk_movimentos_tokens_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.movimentos_tokens: ~0 rows (aproximadamente)
DELETE FROM `movimentos_tokens`;

-- Copiando estrutura para tabela crownly.sessoes_leitura
DROP TABLE IF EXISTS `sessoes_leitura`;
CREATE TABLE IF NOT EXISTS `sessoes_leitura` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `livro_id` int(11) NOT NULL,
  `iniciado_em` datetime NOT NULL,
  `pausada_em` datetime DEFAULT NULL,
  `tempo_pausado_segundos` int(11) NOT NULL DEFAULT 0,
  `finalizado_em` datetime DEFAULT NULL,
  `duracao_segundos` int(11) DEFAULT 0,
  `pagina_inicial` int(11) DEFAULT 0,
  `pagina_final` int(11) DEFAULT 0,
  `paginas_lidas` int(11) DEFAULT 0,
  `criado_em` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_sessao_usuario` (`usuario_id`),
  KEY `fk_sessao_livro` (`livro_id`),
  CONSTRAINT `fk_sessao_livro` FOREIGN KEY (`livro_id`) REFERENCES `livros` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sessao_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.sessoes_leitura: ~0 rows (aproximadamente)
DELETE FROM `sessoes_leitura`;

-- Copiando estrutura para tabela crownly.usuarios
DROP TABLE IF EXISTS `usuarios`;
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nome` varchar(100) NOT NULL,
  `username` varchar(50) NOT NULL,
  `email` varchar(150) NOT NULL,
  `senha_hash` varchar(255) NOT NULL,
  `foto_url` text DEFAULT NULL,
  `tema` varchar(10) DEFAULT 'light',
  `saldo_tokens` int(11) NOT NULL DEFAULT 0,
  `criado_em` timestamp NULL DEFAULT current_timestamp(),
  `atualizado_em` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `onboarding_concluido` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.usuarios: ~2 rows (aproximadamente)
DELETE FROM `usuarios`;
INSERT INTO `usuarios` (`id`, `nome`, `username`, `email`, `senha_hash`, `foto_url`, `tema`, `saldo_tokens`, `criado_em`, `atualizado_em`, `onboarding_concluido`) VALUES
	(1, 'Asheley', 'asheley', 'asheley@email.com', '$2b$10$ivdTrhvDHVolW.UB6PxJ0.tjdu.i0TErDZxHtqy6BDW4bZZpfC8Aq', NULL, 'light', 0, '2026-10-01 23:12:02', '2026-10-01 23:12:02', 0),
	(2, 'Teste1', 'teste1', 'teste1@gmail.com', '$2b$10$./i5Tlu9GhnDefwBGLAT3eSZNQvj.2LY7nshqGnGcv3IbRxStosii', NULL, 'light', 0, '2026-10-01 23:26:10', '2026-10-09 18:13:30', 1);

-- Copiando estrutura para tabela crownly.usuario_conquistas
DROP TABLE IF EXISTS `usuario_conquistas`;
CREATE TABLE IF NOT EXISTS `usuario_conquistas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `conquista_id` int(11) NOT NULL,
  `progresso` int(11) DEFAULT 0,
  `desbloqueada` tinyint(1) DEFAULT 0,
  `favorita` tinyint(1) DEFAULT 0,
  `desbloqueada_em` datetime DEFAULT NULL,
  `atualizado_em` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `usuario_id` (`usuario_id`,`conquista_id`),
  KEY `fk_usuario_conquista_conquista` (`conquista_id`),
  CONSTRAINT `fk_usuario_conquista_conquista` FOREIGN KEY (`conquista_id`) REFERENCES `conquistas` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_usuario_conquista_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.usuario_conquistas: ~12 rows (aproximadamente)
DELETE FROM `usuario_conquistas`;
INSERT INTO `usuario_conquistas` (`id`, `usuario_id`, `conquista_id`, `progresso`, `desbloqueada`, `favorita`, `desbloqueada_em`, `atualizado_em`) VALUES
	(1, 2, 6, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(2, 2, 7, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(3, 2, 8, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(4, 2, 9, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(5, 2, 10, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(6, 2, 11, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(7, 2, 12, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(8, 2, 13, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(9, 2, 14, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(10, 2, 15, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(11, 2, 16, 0, 0, 0, NULL, '2026-10-07 22:22:37'),
	(12, 2, 17, 0, 0, 0, NULL, '2026-10-07 22:22:37');

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
