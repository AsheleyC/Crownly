const fs = require('fs');
const path = require('path');

const arquivo = path.resolve(
    process.cwd(),
    'src/screens/livros/AdicionarLivroScreen.js'
);

if (!fs.existsSync(arquivo)) {
    console.error('Execute na pasta mobile. Arquivo não encontrado:', arquivo);
    process.exit(1);
}

let codigo = fs.readFileSync(arquivo, 'utf8');

if (codigo.includes('MAX_PAGINAS_CATEGORIA = 6')) {
    console.error('A correção parece já ter sido aplicada.');
    process.exit(1);
}

function trocar(antigo, novo, nome) {
    if (!codigo.includes(antigo)) {
        throw new Error(`Trecho não encontrado: ${nome}. Nenhum arquivo foi alterado.`);
    }
    codigo = codigo.replace(antigo, novo);
}

function substituirEntre(inicio, fim, conteudo, nome) {
    const a = codigo.indexOf(inicio);
    const b = codigo.indexOf(fim, a);
    if (a < 0 || b < 0) throw new Error(`Não encontrei: ${nome}.`);
    codigo = codigo.slice(0, a) + conteudo + codigo.slice(b);
}

trocar(
    'const LIMITE_POR_PAGINA = 9;',
    `const LIMITE_POR_PAGINA = 9;
const MAX_PAGINAS_CATEGORIA = 6;
const LIMITE_FECHAR_CARD = 135;`,
    'constantes'
);

substituirEntre(
    'function combinarListas(',
    '\nasync function consultarLivros(',
    `function combinarListas(lists, quantidade = LIMITE_POR_PAGINA) {
    const resultado = [];
    const vistos = new Set();
    const porAutor = new Map();
    const reserva = [];
    const maior = Math.max(0, ...lists.map(lista => lista.length));

    for (let posicao = 0; posicao < maior; posicao++) {
        for (const lista of lists) {
            const livro = lista[posicao];
            if (!livro?.titulo || !livro?.capa_url || !livro?.provider_id) continue;

            const chave = chaveEdicao(livro);
            if (vistos.has(chave)) continue;

            const autor = normalizarTexto(livro.autor || '');

            if ((porAutor.get(autor) || 0) >= 3) {
                reserva.push(livro);
                continue;
            }

            vistos.add(chave);
            porAutor.set(autor, (porAutor.get(autor) || 0) + 1);
            resultado.push(livro);

            if (resultado.length >= quantidade) return resultado;
        }
    }

    for (const livro of reserva) {
        if (resultado.length >= quantidade) break;

        const chave = chaveEdicao(livro);
        if (!vistos.has(chave)) {
            vistos.add(chave);
            resultado.push(livro);
        }
    }

    return resultado;
}
`,
    'agrupamento de livros'
);

substituirEntre(
    'async function obterPaginaCategoria(',
    '\nfunction mensagemDoErro(',
    `async function obterPaginaCategoria(id, pagina, token, preferencias = [], aoReceber = null) {
    const categoria = CATEGORIAS.find(item => item.id === id) || CATEGORIAS[0];

    const favoritos = [...new Set(
        preferencias.map(genero => idGeneroPreferido(genero.nome)).filter(Boolean)
    )];

    const generos = favoritos.length ? favoritos : ['romance', 'fantasia', 'misterio'];
    const generoAtual = id === 'todos' ? generos[(pagina - 1) % generos.length] : id;
    const referencias = DESTAQUES_GENEROS[generoAtual] || [];

    const indiceAutor = Math.floor(
        (pagina - 1) / (id === 'todos' ? generos.length : 1)
    ) % Math.max(referencias.length, 1);

    const autor = referencias[indiceAutor]
        ?.replace(/^inauthor:\\s*"?(.+?)"?$/i, '$1')
        .replace(/"$/g, '') || null;

    const assunto = (
        id === 'todos'
            ? CATEGORIAS.find(item => item.id === generoAtual)
            : categoria
    )?.query || 'subject:fiction';

    const consultas = [
        autor ? { termo: autor, pagina: 1 } : null,
        { termo: assunto, pagina }
    ].filter(Boolean);

    const listas = [];
    let ultimoErro = null;

    for (const consulta of consultas) {
        try {
            const dados = await consultarLivros(consulta.termo, consulta.pagina, token);
            listas.push(organizarCategoria(dados.resultados || []));

            const parcial = combinarListas(listas);

            if (parcial.length && typeof aoReceber === 'function') {
                aoReceber({
                    resultados: parcial,
                    pagina,
                    temMais: pagina < MAX_PAGINAS_CATEGORIA
                });
            }

            if (parcial.length >= LIMITE_POR_PAGINA) break;
        } catch (error) {
            ultimoErro = error;
            console.warn('Catálogo: consulta complementar falhou:', mensagemDoErro(error));
        }
    }

    const resultados = combinarListas(listas);

    if (!resultados.length && ultimoErro) throw ultimoErro;

    return {
        resultados,
        pagina,
        temMais: resultados.length > 0 && pagina < MAX_PAGINAS_CATEGORIA
    };
}
`,
    'busca de categorias'
);

trocar(
    'const podeCarregarMais = useRef(false);',
    '',
    'carregamento automático'
);

trocar(
    '    const sheetScrollY = useRef(0);',
    `    const sheetScrollY = useRef(0);
    const sheetFechandoRef = useRef(false);`,
    'referência do card'
);

substituirEntre(
    '    const sheetPanResponder = useRef(',
    '\n    function abrirDialogo(',
    `    const sheetPanResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,
            onStartShouldSetPanResponderCapture: () => false,

            onMoveShouldSetPanResponder: (_, gesto) => {
                if (sheetFechandoRef.current) return false;

                const vertical =
                    Math.abs(gesto.dy) > 7 &&
                    Math.abs(gesto.dy) > Math.abs(gesto.dx);

                if (!vertical) return false;
                if (!sheetExpandidoRef.current) return true;

                return gesto.dy > 0 && sheetScrollY.current <= 1;
            },

            onMoveShouldSetPanResponderCapture: (_, gesto) => {
                if (sheetFechandoRef.current) return false;

                const vertical =
                    Math.abs(gesto.dy) > 7 &&
                    Math.abs(gesto.dy) > Math.abs(gesto.dx);

                if (!vertical) return false;
                if (!sheetExpandidoRef.current) return true;

                return gesto.dy > 0 && sheetScrollY.current <= 1;
            },

            onPanResponderGrant: () => {
                sheetTranslateY.stopAnimation();
                sheetInicioArraste.current = sheetPosicao.current;
            },

            onPanResponderMove: (_, gesto) => {
                const novaPosicao = Math.max(
                    0,
                    Math.min(SHEET_MAX_HEIGHT + 100, sheetInicioArraste.current + gesto.dy)
                );

                sheetPosicao.current = novaPosicao;
                sheetTranslateY.setValue(novaPosicao);
            },

            onPanResponderRelease: (_, gesto) => {
                const ultrapassouLimite =
                    sheetPosicao.current > SHEET_COLLAPSED_OFFSET + LIMITE_FECHAR_CARD;

                const arrasteRapido = gesto.dy > 65 && gesto.vy > 1.2;

                if (ultrapassouLimite || arrasteRapido) {
                    fecharModalLivroComAnimacao();
                    return;
                }

                if (gesto.vy < -0.28) moverSheet(true);
                else if (gesto.vy > 0.28) moverSheet(false);
                else moverSheet(sheetPosicao.current < SHEET_COLLAPSED_OFFSET * 0.55);
            },

            onPanResponderTerminate: () => {
                if (sheetPosicao.current > SHEET_COLLAPSED_OFFSET + LIMITE_FECHAR_CARD) {
                    fecharModalLivroComAnimacao();
                } else {
                    moverSheet(sheetPosicao.current < SHEET_COLLAPSED_OFFSET * 0.55);
                }
            },

            onPanResponderTerminationRequest: () => false
        })
    ).current;
`,
    'arraste do card'
);

trocar(
    '            const dados = await obterPaginaCategoria(id, 1, token, preferenciasAtuais.current);',
    `            const dados = await obterPaginaCategoria(id, 1, token, preferenciasAtuais.current, parcial => {
                if (numeroRequisicao === requisicaoAtual.current) {
                    setResultados(parcial.resultados);
                    setTemMais(parcial.temMais);
                }
            });`,
    'carregamento progressivo'
);

trocar(
    'if (carregando || carregandoMais || !temMais || !podeCarregarMais.current) return;',
    'if (carregando || carregandoMais || !temMais) return;',
    'carregar mais manualmente'
);

trocar(
    'podeCarregarMais.current = false;',
    '',
    'remover controle de rolagem'
);

trocar(
    '            setTemMais(Boolean(dados.temMais ?? dados.tem_mais) && novos.length > 0 && lista.length > resultados.length);',
    `            const aindaTem = Boolean(dados.temMais ?? dados.tem_mais) && lista.length > resultados.length;
            setTemMais(aindaTem);`,
    'paginação'
);

trocar(
    '                    temMais: Boolean(dados.temMais ?? dados.tem_mais)',
    '                    temMais: aindaTem',
    'cache da paginação'
);

trocar(
    `    function abrirLivro(livro) {
        setErro('');`,
    `    function abrirLivro(livro) {
        sheetFechandoRef.current = false;
        setErro('');`,
    'abertura do card'
);

substituirEntre(
    '    function fecharModalLivro() {',
    '\n    async function adicionarNaEstante(',
    `    function fecharModalLivro() {
        setModalLivro(false);
        setLivroSelecionado(null);
        setErro('');
        sheetFechandoRef.current = false;

        sheetTranslateY.stopAnimation();
        sheetPosicao.current = SHEET_COLLAPSED_OFFSET;
        sheetInicioArraste.current = SHEET_COLLAPSED_OFFSET;
        sheetExpandidoRef.current = false;
        sheetScrollY.current = 0;
        sheetTranslateY.setValue(SHEET_COLLAPSED_OFFSET);

        setSheetExpandido(false);
    }

    function fecharModalLivroComAnimacao() {
        if (sheetFechandoRef.current) return;

        sheetFechandoRef.current = true;
        sheetTranslateY.stopAnimation();

        Animated.timing(sheetTranslateY, {
            toValue: SHEET_MAX_HEIGHT + 110,
            duration: 230,
            useNativeDriver: true
        }).start(() => fecharModalLivro());
    }
`,
    'fechamento animado'
);

substituirEntre(
    '    function renderRodapeCatalogo() {',
    '\n    function renderCatalogo(',
    `    function renderRodapeCatalogo() {
        if (carregandoMais) {
            return (
                <View style={styles.loadingMore}>
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                    <Text style={[styles.loadingMoreText, { color: theme.colors.textSecondary }]}>
                        Carregando mais livros...
                    </Text>
                </View>
            );
        }

        if (!temMais) return <View style={styles.footerSpace} />;

        return (
            <View style={styles.loadMoreArea}>
                <Button mode="outlined" onPress={carregarMaisResultados} style={styles.loadMoreButton}>
                    Carregar mais livros
                </Button>
            </View>
        );
    }
`,
    'rodapé da grade'
);

trocar(
    `                        onScrollBeginDrag={() => {
                            podeCarregarMais.current = true;
                        }}
                        onEndReached={carregarMaisResultados}
                        onEndReachedThreshold={0.35}
`,
    '',
    'paginação automática'
);

trocar(
    'onRequestClose={fecharModalLivro}',
    'onRequestClose={fecharModalLivroComAnimacao}',
    'fechar pelo Android'
);

trocar(
    'onPress={fecharModalLivro}',
    'onPress={fecharModalLivroComAnimacao}',
    'fechar ao tocar fora'
);

trocar(
    `    footerSpace: {
        height: 20
    },`,
    `    footerSpace: {
        height: 20
    },

    loadMoreArea: {
        alignItems: 'center',
        paddingTop: 12,
        paddingBottom: 36
    },

    loadMoreButton: {
        borderRadius: 18,
        minWidth: 190
    },`,
    'estilo do botão'
);

const backup = arquivo + '.backup.js';

fs.copyFileSync(arquivo, backup);
fs.writeFileSync(arquivo, codigo, 'utf8');

console.log('Crownly atualizado!');
console.log('Cópia de segurança:', backup);