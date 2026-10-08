
require('dotenv').config();

const ip = require('ip');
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

app.use(cors());
app.use(express.json({ limit: '12mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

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
        const [resultado] = await pool.query('SELECT NOW() AS horario');

        return res.json({
            api: 'online',
            banco: 'conectado',
            horario: resultado[0].horario
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            api: 'online',
            banco: 'erro',
            erro: error.message
        });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor rodando em: http://${ip.address()}:${PORT}`);
});