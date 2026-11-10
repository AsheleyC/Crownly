require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const pool = require('./src/database/connection');

const authRoutes = require('./src/routes/authRoutes');
const perfilRoutes = require('./src/routes/perfilRoutes');
const livroRoutes = require('./src/routes/livroRoutes');
const bibliotecaRoutes = require('./src/routes/bibliotecaRoutes');
const estanteRoutes = require('./src/routes/estanteRoutes');
const leituraRoutes = require('./src/routes/leituraRoutes');
const insightRoutes = require('./src/routes/insightRoutes');
const conquistaRoutes = require('./src/routes/conquistaRoutes');
const anotacaoRoutes = require('./src/routes/anotacaoRoutes');
const homeRoutes = require('./src/routes/homeRoutes');
const preferenciasRoutes = require('./src/routes/preferenciasRoutes');

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '12mb' }));

app.use('/uploads', express.static(
    path.join(__dirname, 'uploads')
));

app.use('/auth', authRoutes);
app.use('/perfil', perfilRoutes);
app.use('/livros', livroRoutes);
app.use('/biblioteca', bibliotecaRoutes);
app.use('/estantes', estanteRoutes);
app.use('/leitura', leituraRoutes);
app.use('/insights', insightRoutes);
app.use('/conquistas', conquistaRoutes);
app.use('/anotacoes', anotacaoRoutes);
app.use('/home', homeRoutes);
app.use('/preferencias', preferenciasRoutes);

app.get('/', (req, res) => {
    res.json({
        mensagem: 'API Crownly funcionando'
    });
});

app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');

        return res.json({
            api: 'online',
            banco: 'conectado'
        });
    } catch (error) {
        console.error('Falha na verificação do banco:', error);

        return res.status(503).json({
            api: 'online',
            banco: 'indisponível'
        });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
    console.log(
        `Servidor Crownly rodando na porta ${PORT}`
    );
});