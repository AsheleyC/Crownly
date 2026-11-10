-- --------------------------------------------------------
-- Servidor:                     127.0.0.1
-- Versão do servidor:           12.3.3-MariaDB - MariaDB Server
-- OS do Servidor:               Win64
-- HeidiSQL Versão:              12.20.0.7320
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

-- Copiando dados para a tabela crownly.anotacoes: ~0 rows (aproximadamente)
DELETE FROM `anotacoes`;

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
  `resenha` text DEFAULT NULL,
  `titulo_personalizado` varchar(200) DEFAULT NULL,
  `autor_personalizado` varchar(150) DEFAULT NULL,
  `total_paginas_personalizado` int(11) DEFAULT NULL,
  `total_capitulos_personalizado` int(11) DEFAULT NULL,
  `genero_personalizado` text DEFAULT NULL,
  `descricao_personalizada` text DEFAULT NULL,
  `isbn_personalizado` varchar(20) DEFAULT NULL,
  `editora_personalizada` varchar(150) DEFAULT NULL,
  `ano_publicacao_personalizado` int(11) DEFAULT NULL,
  `idioma_personalizado` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `usuario_id` (`usuario_id`,`livro_id`),
  KEY `fk_biblioteca_livro` (`livro_id`),
  CONSTRAINT `fk_biblioteca_livro` FOREIGN KEY (`livro_id`) REFERENCES `livros` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_biblioteca_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=74 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.biblioteca: ~0 rows (aproximadamente)
DELETE FROM `biblioteca`;
INSERT INTO `biblioteca` (`id`, `usuario_id`, `livro_id`, `status`, `pagina_atual`, `favorito`, `nota`, `formato`, `data_inicio`, `data_fim`, `criado_em`, `atualizado_em`, `capitulo_atual`, `capa_personalizada_url`, `lombada_personalizada_url`, `resenha`, `titulo_personalizado`, `autor_personalizado`, `total_paginas_personalizado`, `total_capitulos_personalizado`, `genero_personalizado`, `descricao_personalizada`, `isbn_personalizado`, `editora_personalizada`, `ano_publicacao_personalizado`, `idioma_personalizado`) VALUES
	(11, 1, 11, 'lido', 0, 0, 4.0, NULL, NULL, '2026-06-06', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(12, 1, 12, 'lido', 0, 0, 4.0, NULL, NULL, '2026-06-30', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'A história acompanha America, uma jovem que participa de uma seleção para se tornar princesa, vivendo sob a constante pressão do palácio e das expectativas do rei e da sociedade. Ao longo do enredo, há uma intensa troca de olhares, momentos de aproximação e diálogos carregados de emoções, especialmente entre America e Maxon, o príncipe.\r\n\r\n Apesar do forte clima de atração e do interesse mútuo, o relacionamento dos dois é marcado por obstáculos, segredos e a forte influência de convenções sociais e pressões externas. \r\n\r\nO mais frustrante — e viciante — é que eles nunca ficam completamente juntos até o desfecho, o que mantém o leitor na expectativa constante de um beijo ou de uma decisão amorosa definitiva. \r\n\r\nA narrativa destaca essa espera, criando uma tensão irresistível, enquanto America luta contra seus sentimentos, dúvidas e a necessidade de cumprir seu papel na corte.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(13, 1, 13, 'lido', 0, 0, 4.0, NULL, NULL, '2026-04-21', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(14, 1, 14, 'lido', 0, 0, 4.0, NULL, NULL, '2026-07-27', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(15, 1, 15, 'lido', 0, 0, 4.0, NULL, NULL, '2026-05-20', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(16, 1, 16, 'quero_ler', 0, 0, NULL, NULL, NULL, NULL, '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(17, 1, 17, 'lido', 0, 0, 4.0, NULL, '2026-09-10', '2026-09-18', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'Cara, que final foi esse??? Essa autora só tá de brincadeira com nossa cara, só pode. \r\n\r\nAgora lá se vai mais um ano de espera para gastar mais dinheiro.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(18, 1, 18, 'lido', 0, 0, 4.5, NULL, '2026-09-03', '2026-09-08', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'Gente, que final foi esse... chocada (nem tanto, meio que esperava)\r\n\r\nMuito bom o livro, a leitura é tão fácil quando os outros.\r\n\r\nNão vejo a hora de ler o próximo (chega quinta)\r\n\r\nQuando eu cheguei no final, ri acho que a autora quis acabar logo e começou a jogar tudo de uma vez, deu tudo errado e tudo certo (nem tanto), foi meio confuso, mas pelo menos eu tive mais do que migalhas nesse aí (finalmente)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(19, 1, 19, 'lido', 0, 0, 4.5, NULL, NULL, '2026-07-07', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(20, 1, 20, 'lido', 0, 0, 4.0, NULL, '2026-08-22', '2026-08-30', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(21, 1, 21, 'lido', 0, 0, 3.5, NULL, '2026-09-13', '2026-09-14', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'Isso aqui parece mais é uma fanfic de watpad, mas ele te prende de um jeito.\r\n\r\nO livro não foi o melhor que eu já li na minha vida, mas ele é gostosinho e você lê rápido também. A escrita é fácil de entender.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(22, 1, 22, 'lido', 0, 0, 4.5, NULL, '2026-08-18', '2026-08-21', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'Eu vivendo de migalhas de romance 😭😭\r\n\r\nRealmente, muito bom, amei o livro. No começo achei a Evie meio irritante, mas depois me acostumei com ela, talvez seja por que eu me sinta parecida com ela e me ache irritante também.\r\n\r\nO vilão (Trystan) é um amorzinho, mesmo que o "nome" não revele o mesmo, mas ele é maravilhoso. \r\n\r\nA história é super tranquila, é um livro muito suave de ler e divertido também, acho que é voltado mais para o público jovem (12/14), mas indico super 😍', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(23, 1, 23, 'lido', 0, 0, 4.0, NULL, NULL, '2026-06-27', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(24, 1, 24, 'lendo', 0, 0, NULL, NULL, NULL, NULL, '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(25, 1, 25, 'lido', 0, 0, 4.5, NULL, NULL, '2026-04-18', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(26, 1, 26, 'lido', 0, 0, 3.5, NULL, NULL, '2026-04-28', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(27, 1, 27, 'lendo', 0, 0, NULL, NULL, NULL, NULL, '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(28, 1, 28, 'lido', 0, 0, 4.0, NULL, '2026-10-09', '2026-10-14', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'Muito gostosinho de ler, li intercalado com outro livro e foi super rápida a leitura.\r\n\r\nComo é um conto, é mais para voltarmos aquela realidade, e funcionou, matei a saudade...\r\n\r\nAinda quero logo a continuação de Tempestade de Ônix!!\r\n\r\nAchei super gostoso saber como cada cavaleiro conseguiu seu dragão.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(29, 1, 29, 'lido', 0, 0, 5.0, NULL, '2026-10-16', '2026-10-21', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'Cara, que livro bom, ele te segura a história inteira, apaixonei.\r\n\r\nDiferente de outros livros de guerra, nesse, você "vê a guerra" não pelo ponto de vista de quem está lutando (como normalmente), você vê a partir do ponto de vista de uma cidadã que vai para perto da linha de frente escrever sobre.\r\n\r\nEle te mostra, não apenas a guerra como luta e mais luta, mas a dor da guerra.\r\n\r\nUm livro fácil de ler, gostoso, te prende em TODOS os capítulos e temos o nosso romance, que é suave e gostoso também de ler. Você ri, chora (eu chorei 😅) e sente tudo..\r\n\r\nMaravilhoso!!', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(30, 1, 30, 'lido', 0, 0, 4.0, NULL, NULL, '2026-04-05', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(31, 1, 31, 'lido', 0, 0, 3.5, NULL, NULL, '2026-06-04', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(32, 1, 32, 'lido', 0, 0, 3.0, NULL, '2026-09-20', '2026-09-29', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(33, 1, 33, 'lido', 0, 0, 4.0, NULL, '2026-08-23', '2026-08-24', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'O livro em silêncio é bom, a história também, mas tipo assim, é bem cinquenta tons de cinza. \r\n\r\nNão tem muito desenvolvimento de personagens, só romance mesmo, mas os protagonista são legais...', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(34, 1, 34, 'lido', 0, 0, 4.5, NULL, NULL, '2026-08-04', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'QUE LIVRO BOM... Eu vi várias opiniões, teve gente que gostou e teve gente que odiou. \r\n\r\nMas, sinceramente... esse livro é maravilhoso, me passa muito uma vibe de "ACOTAR", acho que a autora se inspirou, e realmente, é muiitooo bom.\r\n\r\nClaro, algumas partes são meio confusas, mas para a Ali, que escreve romance, entrar nesse mundo da fantasia, eu aprovo', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(35, 1, 35, 'lido', 0, 0, 2.5, NULL, '2026-09-30', '2026-10-15', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'Eu vou ser bem sincera, li por causa da série e acho que coloquei muito espectativa em um livro ruim.\r\n\r\nDe verdade, a escrita pode até ser "fácil", mas eu não gostei! \r\n\r\nOs personagens (principalmente masculinos) TODOS super machistas e tals, irritantes.\r\n\r\nGente, pelo amor né?! As cenas de hot são escritas bem ... sem ter palavra melhor: nojentas.\r\n\r\nEu não sei como a Prime fez o milagre da série sem bem melhor. \r\n\r\nDemorei horrores para terminar de ler e me senti sendo "obrigada" a terminar.\r\n\r\nHá quem goste, e eu não julgo, mas eu não gostei.\r\n\r\nLeria os próximos? Muito provavelmente não. Vou esperar a Prime lançar a próxima temporada mesmo...', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(36, 1, 36, 'lido', 0, 0, 4.5, NULL, '2026-11-03', '2026-11-05', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(37, 1, 37, 'lido', 0, 0, 3.0, NULL, NULL, '2026-04-05', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(38, 1, 38, 'lido', 0, 0, 4.0, NULL, NULL, '2026-08-14', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(39, 1, 39, 'lido', 0, 0, 4.0, NULL, NULL, '2026-05-08', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(40, 1, 40, 'lido', 0, 0, 5.0, NULL, '2026-10-21', '2026-10-28', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(41, 1, 41, 'lido', 0, 0, 4.5, NULL, NULL, '2026-06-01', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(42, 1, 42, 'lido', 0, 0, 4.0, NULL, '2026-07-27', '2026-07-29', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
	(43, 1, 43, 'lido', 0, 0, 4.0, NULL, NULL, '2026-09-13', '2026-11-10 18:07:31', '2026-11-10 18:07:31', 0, NULL, NULL, 'Cara.. que final é esse?? eu queria saber o que houve 😭😭😭\r\n\r\nComo assim o Xaden vai embora, pede ela em casamento e ela pede para a Imogen apagar a memória dela?? E eu fico como!! CURIOSÍSSIMA!!\r\n\r\nDemorei horrores para terminar esse livro, no começo ele foi meio (muito) chato de ler, mas chegou +/- nos 60% que eu fiquei realmente presa.\r\n\r\nDaí, agora que eu comecei a gostar essa bomba termina 😡😭', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL);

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

-- Copiando estrutura para tabela crownly.estante_decoracoes
DROP TABLE IF EXISTS `estante_decoracoes`;
CREATE TABLE IF NOT EXISTS `estante_decoracoes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `estante_id` int(11) NOT NULL,
  `item_id` int(11) NOT NULL,
  `posicao` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_estante_item` (`estante_id`,`item_id`),
  UNIQUE KEY `uq_estante_posicao` (`estante_id`,`posicao`),
  CONSTRAINT `fk_decoracao_estante` FOREIGN KEY (`estante_id`) REFERENCES `estantes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.estante_decoracoes: ~0 rows (aproximadamente)
DELETE FROM `estante_decoracoes`;

-- Copiando estrutura para tabela crownly.estante_livros
DROP TABLE IF EXISTS `estante_livros`;
CREATE TABLE IF NOT EXISTS `estante_livros` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `estante_id` int(11) NOT NULL,
  `livro_id` int(11) NOT NULL,
  `adicionado_em` timestamp NULL DEFAULT current_timestamp(),
  `visualizacao` varchar(20) DEFAULT 'capa',
  `ordem` int(11) DEFAULT 0,
  `inicio_pilha` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `estante_id` (`estante_id`,`livro_id`),
  KEY `fk_estante_livro_livro` (`livro_id`),
  CONSTRAINT `fk_estante_livro_estante` FOREIGN KEY (`estante_id`) REFERENCES `estantes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_estante_livro_livro` FOREIGN KEY (`livro_id`) REFERENCES `livros` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.estante_livros: ~0 rows (aproximadamente)
DELETE FROM `estante_livros`;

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
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.estantes: ~0 rows (aproximadamente)
DELETE FROM `estantes`;

-- Copiando estrutura para tabela crownly.generos_literarios
DROP TABLE IF EXISTS `generos_literarios`;
CREATE TABLE IF NOT EXISTS `generos_literarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nome` varchar(100) NOT NULL,
  `ativo` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_genero_nome` (`nome`)
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.generos_literarios: ~20 rows (aproximadamente)
DELETE FROM `generos_literarios`;
INSERT INTO `generos_literarios` (`id`, `nome`, `ativo`) VALUES
	(1, 'Romance', 1),
	(2, 'Fantasia', 1),
	(3, 'Romantasia', 1),
	(4, 'Ficção científica', 1),
	(5, 'Mistério', 1),
	(6, 'Suspense', 1),
	(7, 'Terror', 1),
	(8, 'Clássicos', 1),
	(9, 'Jovem adulto', 1),
	(10, 'Ficção', 1),
	(11, 'Aventura', 1),
	(12, 'Drama', 1),
	(13, 'Biografia', 1),
	(14, 'Autobiografia', 1),
	(15, 'História', 1),
	(16, 'Tecnologia', 1),
	(17, 'Poesia', 1),
	(18, 'Contos', 1),
	(19, 'Não ficção', 1),
	(20, 'Desenvolvimento pessoal', 1);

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
  `genero` text DEFAULT NULL,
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
) ENGINE=InnoDB AUTO_INCREMENT=74 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.livros: ~10 rows (aproximadamente)
DELETE FROM `livros`;
INSERT INTO `livros` (`id`, `titulo`, `titulo_original`, `autor`, `capa_url`, `lombada_url`, `total_paginas`, `genero`, `descricao`, `isbn`, `criado_em`, `editora`, `ano_publicacao`, `idioma`, `origem`, `isbn_10`, `isbn_13`, `total_capitulos`, `google_books_id`, `open_library_id`, `capa_fonte`, `dados_atualizados_em`, `open_library_work_id`, `open_library_edition_id`, `capa_status`, `dados_fonte`) VALUES
	(1, 'O Príncipe Cruel', 'The Cruel Prince', 'Holly Black', 'https://covers.openlibrary.org/b/id/8361789-L.jpg?default=false', NULL, 370, 'Fairies--Fiction.', '**GUARD YOUR MORTAL HEART.**\r\n\r\nJUDE WAS SEVEN WHEN HER PARENTS were murdered and she and her two sisters were stolen away to live in the treacherous High Court of Faerie. Ten years later, Jude wants nothing more than to belong there, despite her mortality. But many of the fey despise humans. Especially Prince Cardan, the youngest and wickedest son of the High King.\r\n\r\nTo win a place at the Court, she must defy him--and face the consequences.\r\n\r\nAs Jude becomes more deeply embroiled in palace intrigues and deceptions, she discovers her own capacity for tricker and bloodshed. But as betrayal threatens to drown the Courts of Faerie in violence, Jude will need to risk her life in a dangerous alliance to save her sisters, and Faerie itself.\r\n\r\nFrom #1 *New York Times* bestselling author Holly Black comes the first book in a stunning new trilogy filled with twists and enchantment, as one girl learns the meaning of true power when she finds herself caught in a web of royal faerie intrigue.\r\n\r\nThis description comes from the publisher. *The Cruel Prince* is the first book of the Folk of the Air trilogy.', '9780316310277', '2026-10-03 01:45:58', 'Little, Brown Books for Young Readers', 2018, NULL, 'open_library', NULL, '9780316310277', NULL, NULL, NULL, 'open_library', '2026-10-02 22:45:58', 'OL17850410W', 'OL26694821M', 'encontrada', 'open_library'),
	(2, 'Pequenos deuses', 'Small Gods', 'Terry Pratchett, Ray Friesen', 'https://covers.openlibrary.org/b/id/15064622-M.jpg?default=false', 'http://192.168.200.158:3000/uploads/livros/usuario-2-livro-2-lombada-1791074056036.png', 308, 'Discworld (Imaginary place)', 'Em Pequenos Deuses, Terry Pratchett faz uso de seu ácido humor para desenvolver uma crítica mordaz à religião institucionalizada. Religião é um assunto controverso em Discworld. Todo mundo tem sua própria opinião e até seus próprios deuses, que podem ser de todas as formas e tamanhos. Nesse ambiente tão competitivo, as divindades precisam marcar presença. No Discworld - mundo palco de suas dezenas de histórias de sucesso -, o deus Om percebe, ao tentar se manifestar na Terra, que ficou preso no corpo de uma pequena tartaruga.\r\n\r\nPrecisará, então, contar com o auxílio do noviço Brutha para descobrir como recobrar seu poder - e a crença que lhe dá vida - ao mesmo tempo em que grandes figurões planejam uma guerra santa. Pratchett, nesta sátira em seu mundo fantástico, volta a fazer o que faz de melhor: usa a fantasia e o humor para falar da realidade. \r\n\r\n \r\n\r\n“Esta sátira sobre a religião institucionalizada e corrompida sugere, com um humor ágil e intrigante, que o poder dos deuses talvez seja proporcional à crença de seus seguidores.” – The Independent\r\n\r\n“A inventividade espetacular de Terry Pratche faz da série Discworld um prazer incessante na ficção moderna.” – Mail on Sunday', '9788528616965', '2026-10-03 23:46:55', 'Bertrand Brasil', 2015, 'pt', 'open_library', NULL, '9788528616965', NULL, NULL, NULL, 'open_library_edition_cover_id', '2026-10-03 21:59:24', 'OL453697W', 'OL59042951M', 'encontrada', 'brasil_api:cbl+open_library'),
	(3, 'A longa viagem a um pequeno planeta hostil', 'The Long Way to a Small, Angry Planet', 'Becky Chambers', 'https://covers.openlibrary.org/b/id/9363549-L.jpg?default=false', NULL, 352, 'Literatura americana', 'When Rosemary Harper joins the crew of the Wayfarer, she isn\'t expecting much. The Wayfarer, a patched-up ship that\'s seen better days, offers her everything she could possibly want: a small, quiet spot to call home for a while, adventure in far-off corners of the galaxy, and distance from her troubled past.\r\nBut Rosemary gets more than she bargained for with the Wayfarer. The crew is a mishmash of species and personalities, from Sissix, the friendly reptilian pilot, to Kizzy and Jenks, the constantly sparring engineers who keep the ship running. Life on board is chaotic, but more or less peaceful - exactly what Rosemary wants.\r\nUntil the crew are offered the job of a lifetime: the chance to build a hyperspace tunnel to a distant planet.', '9788594540508', '2026-10-04 13:19:25', 'Darkside Books', 2017, 'pt', 'open_library', '8594540507', '9788594540508', NULL, NULL, NULL, 'open_library_edition_cover_id', '2026-10-04 10:19:25', 'OL17716925W', 'OL27975108M', 'encontrada', 'brasil_api:cbl+open_library'),
	(4, 'Dia da Ceifa - no universo de o Empyriano (Coleção Asa e Garra)', NULL, 'Rebecca Yarros', 'https://books.google.com/books/publisher/content?id=aIb1EQAAQBAJ&printsec=frontcover&img=1&zoom=6&edge=curl&imgtk=AFLRE73KU00W9TxKnyQn6R6T3cxmXFOJ33ggRQySeER1aEj-iZ_P9QqeNvA0ynQNP8uM6SnD-nCjL5_5mvwr1aDeztWiQAHzdcFYKGPvVoEkI6cLH2RD2BLyFuavC6p90UWVpZrMliNZ&source=gbs_api', NULL, 304, 'Fiction / Romance / Fantasy / Fiction / Fantasy / Collections & Anthologies', 'Bem-vindo ao Dia da Ceifa, o teste mais brutal e decisivo do Instituto Militar Basgiath. É nesse momento que aspirantes a cavaleiros enfrentam os desafios mais extremos, a fim de conquistar o vínculo com um dragão... ou morrer tentando.\n Em meio a uma competição implacável e ao fogo dos dragões, treze cadetes precisam sobreviver em um campo de batalha onde rivais desesperados farão qualquer coisa para obter vantagem, e os dragões decidem o destino de cada um. Aqui, uma única escolha pode forjar um cavaleiro ou destruí-lo.\n Xaden Riorson, o líder poderoso. Rhiannon Matthias, a amiga astuta. Dain Aetos, o rigoroso defensor das regras. Liam Mairi, o protetor de coração enorme. Ridoc Gamlyn, o brincalhão. Sawyer Henrick, o azarão determinado. Garrick Tavis, o aliado confiável. Imogen Cardulo, a guerreira impulsiva. Bodhi Durran, o braço direito da liderança. Mira Sorrengail, a cavaleira destemida. Brennan Sorrengail, o estrategista brilhante. Aaric Graycastle, o herdeiro inquieto. Sloane Mairi, a irmã determinada.\n No Dia da Ceifa, existe apenas uma regra: não morra.\n  No universo de O Empyriano, Dia da Ceifa reúne treze histórias estreladas pelos personagens favoritos dos leitores – e seus dragões. Além disso, as edições trazem, com exclusividade, ilustrações originais em preto e branco, feitas pelo artista Joe Requeza. \n Aconselha-se entrar em O Empyriano na seguinte ordem de leitura:\n  Quarta Asa Chama de Ferro Tempestade de Ônix  Ainda que Dia da Ceifa possa ser lido como uma introdução à série, o livro contém spoilers e, por isso, a experiência é mais interessante se ele for lido depois de Tempestade de Ônix.', '9788542243666', '2026-10-12 14:29:17', 'Planeta Minotauro', 2026, 'pt-BR', 'google_books', '8542243668', '9788542243666', NULL, 'aIb1EQAAQBAJ', NULL, 'google_books', '2026-10-12 11:29:17', NULL, NULL, 'encontrada', 'google_books+brasil_api'),
	(5, 'Quarta Asa', NULL, 'Rebecca Yarros', 'https://books.google.com/books/publisher/content?id=dSXuEAAAQBAJ&printsec=frontcover&img=1&zoom=6&edge=curl&imgtk=AFLRE73WziM4IkH5yE6BUheKzlEX8v63JWSxSK8WnzwIOzKLbpV5Bv6FMAWP2VsX5jDJaJC_1z2MgEK9Jx4B49XNOEs004jf3xMR2bz1wrloRIysFhd1Yz_MuyqP93vOJdV5IzwwZm7O&source=gbs_api', NULL, 544, 'Fiction / Fantasy / Epic / Fiction / Fantasy / Action & Adventure', 'Um dragão sem seu cavaleiro é uma tragédia.  \n  Um cavaleiro sem seu dragão é um homem morto.  \n  Em Quarta Asa, best-seller #1 do The New York Times, uma jovem precisa sobreviver ao treinamento em uma escola de elite para poderosos cavaleiros de dragões, onde a única regra é se formar... ou morrer tentando.  \nViolet Sorrengail, uma jovem de vinte anos, estava destinada a entrar na Divisão dos Escribas, levando uma vida relativamente tranquila entre os livros e as aulas de História. No entanto, a general comandante das forças de Navarre – também conhecida como sua mãe –, durona como as garras de um dragão, ordena que Violet se junte às centenas de candidatos que buscam se tornar a elite de seu país: cavaleiros de dragões. \nO problema é que, quando você é menor que todos os demais candidatos e certamente mais frágil que eles, a morte está a apenas uma batida de coração de distância... Porque os dragões não se unem a humanos "frágeis". Eles os reduzem a cinzas. \nTodos no Instituto Militar Basgiath têm um objetivo. Com menos dragões disponíveis que cadetes, a maioria estaria disposta a matar Violet para aumentar suas próprias chances de sucesso. O restante a mataria apenas por ser filha de quem é – e um bom exemplo disso parece ser Xaden Riorson, o líder de esquadrão mais poderoso e implacável na Divisão dos Cavaleiros. \nEntre amigos, inimigos e amantes, Violet precisará contar com sua inteligência se quiser sobreviver. Mas as proteções do reino estão falhando e a cada dia que passa a guerra se torna mais mortal. E o pior: Violet começa a suspeitar que a liderança está escondendo um terrível segredo.', '9788542226133', '2026-10-12 14:53:06', 'Planeta Minotauro', 2024, 'pt-BR', 'google_books', '8542226135', '9788542226133', NULL, 'dSXuEAAAQBAJ', NULL, 'google_books', '2026-10-12 11:53:06', NULL, NULL, 'encontrada', 'google_books+brasil_api'),
	(6, 'Corte de asas e ruína (Vol. 3 Corte de espinhos e rosas)', NULL, 'Sarah J. Maas', 'https://books.google.com/books/publisher/content?id=XrU4DwAAQBAJ&printsec=frontcover&img=1&zoom=6&edge=curl&imgtk=AFLRE70opy0KRyrtmbToN-PdoUqZCW4BFrsOjVyMktyahIWdQqB09aovMPyjN5xE6SDdbJCej3zYO8OtQvnYc8aeNH5EQWoBN28z9KlgWBL0fgCb4Fxy-WoRc3OR9TUEmwZm-0K3qUmv&source=gbs_api', NULL, 686, 'Fiction / Fantasy / General / Fiction / General', 'O esperado terceiro volume da série best-seller Corte de espinhos e rosas, da mesma autora da saga Trono de vidro. Mais uma vez, Sarah J. Maas não desaponta. Em Corte de asas e ruína, a guerra se aproxima, um conflito que promete devastar Prythian. Em meio à Corte Primaveril, em um perigoso jogo de intrigas e mentiras, a Grã-Senhora da Corte Noturna esconde seu laço de parceria e sua verdadeira lealdade. Tamlin está fazendo acordos com o invasor, Jurian recuperou suas forças e as rainhas humanas prometem condescender aos desejos de Hybern em troca de imortalidade. Enquanto isso, Feyre e seus amigos precisam aprender em quais Grão-Senhores confiar e procurar aliados nos lugares mais improváveis. Porém, a Quebradora da Maldição ainda tem uma ou duas cartas na manga antes que sua ilha queime.', '9788501112460', '2026-10-12 19:57:43', 'Galera', 2017, 'pt-BR', 'google_books', '8501112461', '9788501112460', NULL, 'XrU4DwAAQBAJ', NULL, 'google_books', '2026-10-12 16:57:43', NULL, NULL, 'encontrada', 'google_books'),
	(7, 'Corte de Névoa e Fúria - ACOTAR 2', NULL, 'Sarah J. Maas', 'https://books.google.com/books/publisher/content?id=QarMEQAAQBAJ&printsec=frontcover&img=1&zoom=1&imgtk=AFLRE71-Ol6dO55Wj5pf-Oq66hpU79cMd8vz2tAZliyq4N2It78Y3AXN5U27-gf5NdY5k80RnpscWti_R9WsjFoihAm-um4M2-1Cki14QiBHQ8xeUc7L9q3F1_MEGEJCjXZpGs8DCEbH&source=gbs_api', NULL, 616, 'Fiction / Fairy Tales, Folk Tales, Legends & Mythology', 'Depois de resgatar o seu amado Tamlin da malvada rainha Amarantha, Feyre regressa à Corte da Primavera com os poderes de uma Fada Suprema. Mas não consegue esquecer os crimes que teve de cometer para salvar o povo de Tamlin... nem o pacto perverso que fez com Rhysand, o Grande Senhor da temível Corte da Noite.\nÀ medida que Feyre é atraída para a sombria teia política e passional de Rhysand, uma guerra iminente aproxima-se e um mal muito mais perigoso do que qualquer rainha ameaça destruir tudo o que Feyre alguma vez tentou proteger. Deverá então enfrentar o seu passado, aceitar os seus novos dons e decidir o seu futuro.', '9789897545849', '2026-10-12 19:57:56', 'Marcador Editora', 2022, 'pt-PT', 'google_books', '9897545840', '9789897545849', NULL, 'QarMEQAAQBAJ', NULL, 'google_books', '2026-10-12 16:57:56', NULL, NULL, 'encontrada', 'google_books'),
	(8, 'Corte de Gelo e Estrelas – ACOTAR 3.1.', NULL, 'Sarah J. Maas', 'https://books.google.com/books/publisher/content?id=nanMEQAAQBAJ&printsec=frontcover&img=1&zoom=1&imgtk=AFLRE70wBuGjQBon3LE5qKH-rqyRQGEIMbj0LVThe77CE79a5ja2duxM94uEJmIoZy7OG1M0eJIWAfqpmV8YBoObCXLWqt5w3IgxmUBM2Sl-xxGrUb5RHVboVdJeQCibjW-tLZvPqPwC&source=gbs_api', NULL, 200, 'Fiction / General', 'Feyre, Rhys e o seu círculo íntimo de amigos ainda estão ocupados a reconstruir a Corte da Noite e a tentar manter a paz, conquistada com muito esforço e perdas pessoais, após a queda da muralha.\n\nO Solstício de Inverno está finalmente próximo e, com isso, também um merecido descanso. A atmosfera festiva não consegue, porém, impedir que as sombras da guerra se aproximem.\n\nNo seu primeiro Solstício como Grande Senhora da Corte da Noite, Feyre ainda lida com os horrores do passado recente e percebe que o seu parceiro e a sua família têm mais cicatrizes do que ela esperava - cicatrizes que podem influenciar o futuro, e a paz, da sua corte.\n\nLigando os acontecimentos de Corte de Asas e Ruína aos posteriores livros da série, Corte de Gelo e Estrelas explora os efeitos de longo alcance de uma guerra devastadora e os laços de amor que se foram estabelecendo.', '9789897546327', '2026-10-12 21:42:28', 'Marcador Editora', 2023, 'pt-PT', 'google_books', '9897546324', '9789897546327', NULL, 'nanMEQAAQBAJ', NULL, 'google_books', '2026-10-12 18:42:28', NULL, NULL, 'encontrada', 'google_books'),
	(9, 'Cidade da Lua Crescente: Casa de Terra e Sangue (Vol. 1) - Edição revista', NULL, 'Sarah J. Maas', 'https://books.google.com/books/publisher/content?id=pOH5DwAAQBAJ&printsec=frontcover&img=1&zoom=6&edge=curl&imgtk=AFLRE71XRqubVJ7tLcmGe9CplZDl8LaspDVFnFoplAvLng7uhyfP9kj8CjIcAE219gHRSuqP7PNsedkMsnW0l6WQ6TrGaVf4n4wVyGiZHn9rcB7HeRAjT_8peZzNjOT5TYAlYYK9CV3r&source=gbs_api', NULL, 744, 'Fiction / Fantasy / General / Fiction / General', 'A autora #1 do New York Times Sarah J. Maas lança sua novíssima série Cidade da Lua Crescente. Neste primeiro volume, Casa de terra e sangue, conhecemos a história da semifeérica Bryce Quinlan, que busca vingança em um mundo de fantasia contemporâneo repleto de magia, perigo e romance abrasador. \n Bryce Quinlan tinha a vida perfeita - trabalhava duro o dia todo e festejava noite adentro -, até que um demônio assassina alguns de seus melhores amigos, deixando-a destruída e mudando sua vida para sempre. Sem entender como sobreviveu ao ataque da besta, a semifeérica tenta superar a perda, com o consolo de que o culpado por conjurar o demônio está atrás das grades. Mas quando os crimes recomeçam, dois anos depois e com as mesmas características, Bryce se vê no meio de uma investigação que pode ajudá-la a vingar a morte dos amigos.\n Hunt Athalar é um notório anjo caído, agora escravizado pelos arcanjos que um dia tentou derrubar. Suas habilidades brutais e força incrível foram definidas para alcançar um único objetivo: assassinar – sem perguntas – os inimigos do seu chefe. Mas com um demônio causando estragos na cidade, ele ofereceu um acordo irresistível: ajudar Bryce a encontrar o assassino, e sua liberdade estará ao seu alcance.\n Enquanto Bryce e Hunt se aprofundam nas entranhas da Cidade da Lua Crescente, eles descobrem um poder sombrio que ameaça tudo e todos que amam, e encontram um no outro uma paixão ardente – que teria o poder de libertar os dois, se eles apenas a aceitassem.\n Com personagens inesquecíveis, romance ardente e um suspense eletrizante a cada virar de página, Casa de terra e sangue é o primeiro volume da nova série de fantasia da autora best-seller no 1 do New York Times, Sarah J. Maas. Com mais de 1 milhão de exemplares vendidos em todo o mundo, Sarah é um fenômeno. Vencedora de três prêmios literários em anos consecutivos, a autora possui uma legião de fãs apaixonados. Agora, estreia brilhantemente no universo da ficção new adult.', '9786555871470', '2026-10-15 17:08:15', 'Editora Record', 2020, 'pt-BR', 'google_books', '6555871474', '9786555871470', NULL, 'pOH5DwAAQBAJ', NULL, 'google_books', '2026-10-15 14:08:15', NULL, NULL, 'encontrada', 'google_books+brasil_api'),
	(10, 'Divinos rivais (Sucesso no TikTok)', NULL, 'Rebecca Ross', 'https://books.google.com/books/publisher/content?id=9lbfEAAAQBAJ&printsec=frontcover&img=1&zoom=6&edge=curl&imgtk=AFLRE71W5lsfg693QVF0d6ph77SdbZYWCJkYfT9Sd_PhEQIwS3N4QzzQJOZVeCklqqR1RCgwCAGfQyGKwq__wavD6ZTVn7o_FuiR0KsJ49heeIndyuFrbY92qtOnlhCYJZlrmt_WMcnl&source=gbs_api', NULL, 454, 'Young Adult Fiction / Fantasy / Historical / Young Adult Fiction / Fantasy / Romance / Young Adult Fiction / Romance / Historical', 'Dois jornalistas rivais encontram o amor em meio a uma guerra entre deuses\nO romance épico com toques de fantasia sucesso do TikTok\n\n\nApós séculos adormecidos, os deuses estão em guerra novamente. No entanto, a única preocupação de Iris Winnow, uma jovem jornalista de dezoito anos, é manter sua família unida e em segurança.\n\n\nEnquanto a mãe de Iris sofre para superar um vício e o irmão está desaparecido em meio às trincheiras da guerra, a melhor forma de a garota atingir seu objetivo é conquistando a vaga de colunista no jornal onde trabalha, a Gazeta de Oath.\n\n\nEnquanto isso, para lidar com suas preocupações, Iris escreve cartas para o irmão. Porém, misteriosamente, elas vão parar nas mãos de Roman Kitt, seu insensível e fascinante rival na redação do jornal.\n\n\nQuando ele passa a responder anonimamente as cartas, os dois criam uma conexão mágica que seguirá Iris até a linha de frente da batalha, em uma busca por seu irmão, pela salvação da humanidade e pelo amor.\n\n\nDivinos rivais é o início de uma emocionante duologia da autora best-seller Rebecca Ross. Um romance repleto de esperança, desilusões e o incomparável poder do amor.', '9786585348256', '2026-10-20 18:15:18', 'Alt', 2023, 'pt-BR', 'google_books', '6585348257', '9786585348256', NULL, '9lbfEAAAQBAJ', NULL, 'google_books', '2026-10-20 15:15:18', NULL, NULL, 'encontrada', 'google_books+brasil_api'),
	(11, 'A Elite (A Seleção #2)', NULL, 'Kiera Cass', NULL, NULL, 360, NULL, NULL, '9788565765121', '2026-11-10 18:07:31', 'Seguinte', 2013, NULL, 'manual', '8565765121', '9788565765121', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(12, 'A Escolha (A Seleção #3)', NULL, 'Kiera Cass', NULL, NULL, 352, NULL, NULL, '9788565765374', '2026-11-10 18:07:31', 'Seguinte', 2014, NULL, 'manual', '8565765377', '9788565765374', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(13, 'A hipótese do amor', NULL, 'Ali Hazelwood', NULL, NULL, 368, NULL, NULL, '9786555656862', '2026-11-10 18:07:31', 'Arqueiro', 2024, NULL, 'manual', '6555656867', '9786555656862', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(14, 'A razão do amor', NULL, 'Ali Hazelwood', NULL, NULL, 336, NULL, NULL, '9786555653991', '2026-11-10 18:07:31', 'Arqueiro', 2022, NULL, 'manual', '655565399X', '9786555653991', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(15, 'A Seleção (A Seleção #1)', NULL, 'Kiera Cass', NULL, NULL, 363, NULL, NULL, '9788565765015', '2026-11-10 18:07:31', 'Seguinte', 2012, NULL, 'manual', '8565765016', '9788565765015', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(16, 'Academia dos casos arquivados (Os Naturais #1)', NULL, 'Jennifer Lynn Barnes', NULL, NULL, 264, NULL, NULL, '9786585348454', '2026-11-10 18:07:31', 'Alt', 2024, NULL, 'manual', '6585348451', '9786585348454', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(17, 'Adversária do Vilão', NULL, 'Hannah Nicole Maehrer, Carlos César da Silva', NULL, NULL, 560, NULL, NULL, '9786552261908', '2026-11-10 18:07:31', 'Alt', 2026, NULL, 'manual', '655226190X', '9786552261908', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(18, 'Aliada do Vilão (Assistente do Vilão #3)', NULL, 'Hannah Nicole', NULL, NULL, 608, NULL, NULL, NULL, '2026-11-10 18:07:31', 'Alt', 2025, NULL, 'manual', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(19, 'Amor, teoricamente', NULL, 'Ali Hazelwood', NULL, NULL, 368, NULL, NULL, '9786555655254', '2026-11-10 18:07:31', 'Arqueiro', 2023, NULL, 'manual', '6555655259', '9786555655254', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(20, 'Aprendiz do Vilão (Assistente do Vilão Livro 2)', NULL, 'Hannah Nicole Maehrer', NULL, NULL, 503, NULL, NULL, '9786585348935', '2026-11-10 18:07:31', 'Alt', 2024, NULL, 'manual', '6585348931', '9786585348935', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(21, 'As sombras da noite', NULL, 'Autumn Woods', NULL, NULL, 352, NULL, NULL, '9788584395101', '2026-11-10 18:07:31', 'Paralela', 2026, NULL, 'manual', '8584395105', '9788584395101', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(22, 'Assistente do Vilão', NULL, 'Hannah Nicole Maehrer', NULL, NULL, 473, NULL, NULL, '9786585348263', '2026-11-10 18:07:31', 'Globo', 2023, NULL, 'manual', '6585348265', '9786585348263', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(23, 'Chama de Ferro (O Empyriano #2)', NULL, 'Rebecca Yarros', NULL, NULL, 784, NULL, NULL, '9788542227802', '2026-11-10 18:07:31', 'Planeta Minotauro', 2024, NULL, 'manual', '8542227808', '9788542227802', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(24, 'Coração de cristal partido', NULL, 'Ariani Castelo', NULL, NULL, 448, NULL, NULL, '9786555326789', '2026-11-10 18:07:31', 'Rocco', 2026, NULL, 'manual', '6555326786', '9786555326789', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(25, 'Corte de asas e ruína', NULL, 'Sarah J. Maas', NULL, NULL, 686, NULL, NULL, '9788501305985', '2026-11-10 18:07:31', 'Galera Record', 2022, NULL, 'manual', '8501305987', '9788501305985', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(26, 'Corte de Gelo e Estrelas (Corte de Espinhos e Rosas #3.1)', NULL, 'Sarah J. Maas', NULL, NULL, 238, NULL, NULL, '9788501115607', '2026-11-10 18:07:31', 'Galera Record', 2018, NULL, 'manual', '8501115606', '9788501115607', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(27, 'Daybreak', NULL, NULL, NULL, NULL, 368, NULL, NULL, '9781638933755', '2026-11-10 18:07:31', 'Macmillan', 2026, NULL, 'manual', '1638933758', '9781638933755', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(28, 'Dia da Ceifa (Asa e Garra #3.5)', NULL, 'Rebecca Yarros', NULL, NULL, 304, NULL, NULL, NULL, '2026-11-10 18:07:31', 'Planeta Minotauro', 2026, NULL, 'manual', '8542443659', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(29, 'Divinos Rivais (Divinos Rivais #1)', NULL, 'Rebecca Ross', NULL, NULL, 464, NULL, NULL, '9786585348164', '2026-11-10 18:07:31', 'Alt', 2023, NULL, 'manual', '6585348168', '9786585348164', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(30, 'Eu e Esse Meu Coração', NULL, 'C.C. Hunter', NULL, NULL, 424, NULL, NULL, '9788555391217', '2026-11-10 18:07:31', 'Jangada', 2018, NULL, 'manual', '8555391210', '9788555391217', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(31, 'Jogo de amor para dois', NULL, 'Ali Hazelwood, Carolina Rodrigues', NULL, NULL, 176, NULL, NULL, '9786555659528', '2026-11-10 18:07:31', 'Editora Arqueiro', 2026, NULL, 'manual', '6555659521', '9786555659528', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(32, 'Não é amor', NULL, 'Ali Hazelwood', NULL, NULL, 368, NULL, NULL, '9786555656480', '2026-11-10 18:07:31', 'Arqueiro', 2024, NULL, 'manual', '6555656484', '9786555656480', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(33, 'No Fundo É Amor', NULL, 'Ali Hazelwood', NULL, NULL, 464, NULL, NULL, NULL, '2026-11-10 18:07:31', 'Arqueiro', 2025, NULL, 'manual', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(34, 'Noiva', NULL, 'Ali Hazelwood', NULL, NULL, 368, NULL, NULL, '9786555656039', '2026-11-10 18:07:31', 'Arqueiro', 2024, NULL, 'manual', '6555656034', '9786555656039', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(35, 'O acordo (Nova edição)', NULL, 'Elle Kennedy, Juliana Romeiro, Raul Loureiro', NULL, NULL, 360, NULL, NULL, '9788584395712', '2026-11-10 18:07:31', 'Paralela', 2026, NULL, 'manual', '8584395717', '9788584395712', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(36, 'O Beijo da Neve', NULL, 'Babi A. Sette', NULL, NULL, 392, NULL, NULL, '9786559242108', '2026-11-10 18:07:31', 'Verus', 2023, NULL, 'manual', '6559242102', '9786559242108', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(37, 'O Fabricante de Lágrimas', NULL, 'Erin Doom', NULL, NULL, 560, NULL, NULL, '9786560050341', '2026-11-10 18:07:31', 'HarperCollins Brasil', 2023, NULL, 'manual', '6560050343', '9786560050341', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(38, 'Parceira (Noiva #2)', NULL, 'Ali Hazelwood', NULL, NULL, 416, NULL, NULL, '9786555658972', '2026-11-10 18:07:31', 'Arqueiro', 2025, NULL, 'manual', '6555658975', '9786555658972', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(39, 'Procura-se um marido', NULL, 'Carina Rissi', NULL, NULL, 476, NULL, NULL, '9788576862925', '2026-11-10 18:07:31', 'Verus', 2013, NULL, 'manual', '8576862921', '9788576862925', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(40, 'Promessas Cruéis (Divinos Rivais #2)', NULL, 'Rebecca Ross', NULL, NULL, 552, NULL, NULL, '9786585348386', '2026-11-10 18:07:31', 'Alt', 2024, NULL, 'manual', '6585348389', '9786585348386', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(41, 'Quarta Asa', NULL, 'Rebecca Yarros', NULL, NULL, 544, NULL, NULL, '9788542225853', '2026-11-10 18:07:31', 'Planeta Minotauro', 2024, NULL, 'manual', '8542225856', '9788542225853', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(42, 'Sapatilhas de gelo', NULL, 'Babi A. Sette', NULL, NULL, 392, NULL, NULL, '9786559243440', '2026-11-10 18:07:31', 'Verus', 2024, NULL, 'manual', '6559243443', '9786559243440', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL),
	(43, 'Tempestade de Ônix (O empiyriano #3)', NULL, 'Rebecca Yarros', NULL, NULL, 608, NULL, NULL, '9788542229172', '2026-11-10 18:07:31', 'Planeta Minotauro', 2025, NULL, 'manual', '8542229177', '9788542229172', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'pendente', NULL);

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
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.sessoes_leitura: ~0 rows (aproximadamente)
DELETE FROM `sessoes_leitura`;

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
) ENGINE=InnoDB AUTO_INCREMENT=25 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.usuario_conquistas: ~12 rows (aproximadamente)
DELETE FROM `usuario_conquistas`;
INSERT INTO `usuario_conquistas` (`id`, `usuario_id`, `conquista_id`, `progresso`, `desbloqueada`, `favorita`, `desbloqueada_em`, `atualizado_em`) VALUES
	(13, 1, 6, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(14, 1, 7, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(15, 1, 8, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(16, 1, 9, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(17, 1, 10, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(18, 1, 11, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(19, 1, 12, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(20, 1, 13, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(21, 1, 14, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(22, 1, 15, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(23, 1, 16, 0, 0, 0, NULL, '2026-11-10 13:53:53'),
	(24, 1, 17, 0, 0, 0, NULL, '2026-11-10 13:53:53');

-- Copiando estrutura para tabela crownly.usuario_decoracoes_unidades
DROP TABLE IF EXISTS `usuario_decoracoes_unidades`;
CREATE TABLE IF NOT EXISTS `usuario_decoracoes_unidades` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `item_id` int(11) NOT NULL,
  `estante_id` int(11) DEFAULT NULL,
  `posicao` int(11) DEFAULT NULL,
  `adquirida_em` timestamp NOT NULL DEFAULT current_timestamp(),
  `x_percent` decimal(5,2) DEFAULT NULL,
  `cor_hex` varchar(7) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_unidade_estante_posicao` (`estante_id`,`posicao`),
  KEY `idx_unidades_usuario_item` (`usuario_id`,`item_id`),
  KEY `idx_unidades_estante` (`estante_id`),
  CONSTRAINT `fk_unidades_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.usuario_decoracoes_unidades: ~0 rows (aproximadamente)
DELETE FROM `usuario_decoracoes_unidades`;

-- Copiando estrutura para tabela crownly.usuario_generos
DROP TABLE IF EXISTS `usuario_generos`;
CREATE TABLE IF NOT EXISTS `usuario_generos` (
  `usuario_id` int(11) NOT NULL,
  `genero_id` int(11) NOT NULL,
  PRIMARY KEY (`usuario_id`,`genero_id`),
  KEY `idx_genero_id` (`genero_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.usuario_generos: ~6 rows (aproximadamente)
DELETE FROM `usuario_generos`;
INSERT INTO `usuario_generos` (`usuario_id`, `genero_id`) VALUES
	(1, 1),
	(1, 2),
	(1, 3),
	(2, 1),
	(2, 2),
	(2, 3);

-- Copiando estrutura para tabela crownly.usuario_recompensas
DROP TABLE IF EXISTS `usuario_recompensas`;
CREATE TABLE IF NOT EXISTS `usuario_recompensas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `item_id` int(11) NOT NULL,
  `equipada` tinyint(1) NOT NULL DEFAULT 0,
  `adquirida_em` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_usuario_item` (`usuario_id`,`item_id`),
  KEY `idx_recompensas_usuario` (`usuario_id`),
  CONSTRAINT `fk_recompensas_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.usuario_recompensas: ~0 rows (aproximadamente)
DELETE FROM `usuario_recompensas`;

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
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Copiando dados para a tabela crownly.usuarios: ~1 rows (aproximadamente)
DELETE FROM `usuarios`;
INSERT INTO `usuarios` (`id`, `nome`, `username`, `email`, `senha_hash`, `foto_url`, `tema`, `saldo_tokens`, `criado_em`, `atualizado_em`, `onboarding_concluido`) VALUES
	(1, 'Asheley Tombolo', 'Asheley', 'asheleycgt@gmail.com', '$2b$10$kVpmXkpCemXjkVljDjD1VuPzS/coRVU32IltOfklHPoytZ3fjfsfa', NULL, 'light', 0, '2026-11-10 13:53:31', '2026-11-10 13:53:42', 1);

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
