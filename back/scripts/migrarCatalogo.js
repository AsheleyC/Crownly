require('dotenv').config();

const pool = require('../src/database/connection');

async function colunaExiste(tabela, coluna) {
    const [resultado] = await pool.query(
        `SELECT COUNT(*) AS total
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = ?
     AND COLUMN_NAME = ?`,
        [tabela, coluna]
    );

    return Number(resultado[0].total) > 0;
}

async function indiceExiste(tabela, indice) {
    const [resultado] = await pool.query(
        `SELECT COUNT(*) AS total
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = ?
     AND INDEX_NAME = ?`,
        [tabela, indice]
    );

    return Number(resultado[0].total) > 0;
}

async function adicionarColuna(tabela, coluna, sql) {
    if (await colunaExiste(tabela, coluna)) {
        console.log(`Coluna ${tabela}.${coluna} já existe.`);
        return;
    }

    await pool.query(sql);
    console.log(`Coluna ${tabela}.${coluna} criada.`);
}

async function adicionarIndice(tabela, indice, sql) {
    if (await indiceExiste(tabela, indice)) {
        console.log(`Índice ${indice} já existe.`);
        return;
    }

    await pool.query(sql);
    console.log(`Índice ${indice} criado.`);
}

async function executar() {
    try {
        console.log('Iniciando migração do catálogo Crownly...\n');

        await adicionarColuna('livros', 'isbn_10', 'ALTER TABLE livros ADD COLUMN isbn_10 VARCHAR(20) NULL AFTER isbn');
        await adicionarColuna('livros', 'isbn_13', 'ALTER TABLE livros ADD COLUMN isbn_13 VARCHAR(20) NULL AFTER isbn_10');
        await adicionarColuna('livros', 'google_books_id', 'ALTER TABLE livros ADD COLUMN google_books_id VARCHAR(100) NULL');
        await adicionarColuna('livros', 'open_library_work_id', 'ALTER TABLE livros ADD COLUMN open_library_work_id VARCHAR(50) NULL');
        await adicionarColuna('livros', 'open_library_edition_id', 'ALTER TABLE livros ADD COLUMN open_library_edition_id VARCHAR(50) NULL');
        await adicionarColuna('livros', 'capa_fonte', 'ALTER TABLE livros ADD COLUMN capa_fonte VARCHAR(30) NULL');
        await adicionarColuna('livros', 'capa_status', "ALTER TABLE livros ADD COLUMN capa_status VARCHAR(20) NOT NULL DEFAULT 'pendente'");
        await adicionarColuna('livros', 'dados_fonte', 'ALTER TABLE livros ADD COLUMN dados_fonte VARCHAR(50) NULL');
        await adicionarColuna('livros', 'dados_atualizados_em', 'ALTER TABLE livros ADD COLUMN dados_atualizados_em DATETIME NULL');

        await adicionarIndice('livros', 'idx_livros_isbn', 'CREATE INDEX idx_livros_isbn ON livros(isbn)');
        await adicionarIndice('livros', 'idx_livros_isbn10', 'CREATE INDEX idx_livros_isbn10 ON livros(isbn_10)');
        await adicionarIndice('livros', 'idx_livros_isbn13', 'CREATE INDEX idx_livros_isbn13 ON livros(isbn_13)');
        await adicionarIndice('livros', 'idx_livros_google_books', 'CREATE INDEX idx_livros_google_books ON livros(google_books_id)');
        await adicionarIndice('livros', 'idx_livros_open_library_edition', 'CREATE INDEX idx_livros_open_library_edition ON livros(open_library_edition_id)');

        await pool.query(
            `UPDATE livros
       SET capa_status = CASE
         WHEN capa_url IS NOT NULL AND TRIM(capa_url) <> '' THEN 'encontrada'
         ELSE 'pendente'
       END`
        );

        console.log('\nMigração concluída.');
    } catch (error) {
        console.error('\nErro na migração:', error);
    } finally {
        await pool.end();
    }
}

executar();