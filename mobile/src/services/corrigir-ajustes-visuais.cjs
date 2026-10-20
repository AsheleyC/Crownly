const fs = require('fs');
const path = require('path');

const diretorioTelas = path.resolve(__dirname, '../screens');

const arquivos = {
    catalogo: path.join(
        diretorioTelas,
        'livros',
        'AdicionarLivroScreen.js'
    ),
    estantes: path.join(
        diretorioTelas,
        'ArrumarEstanteScreen.js'
    ),
    leitura: path.join(
        diretorioTelas,
        'LeituraScreen.js'
    )
};

function trocarUma(texto, antes, depois, descricao) {
    const ocorrencias = texto.split(antes).length - 1;

    if (ocorrencias !== 1) {
        throw new Error(
            `${descricao}: esperada 1 ocorrência, encontradas ${ocorrencias}. Nada foi alterado.`
        );
    }

    return texto.replace(antes, depois);
}

function atualizarCatalogo(texto) {
    texto = trocarUma(
        texto,
        '    function abrirDialogo(\n',
        `    function renderAvisoSobreModal() {
        return (
            <View style={styles.avisoModalOverlay}>
                <View style={[
                    styles.avisoModalCard,
                    { backgroundColor: theme.colors.surface }
                ]}>
                    <Text
                        variant="titleLarge"
                        style={{ color: theme.colors.text, fontWeight: '700' }}
                    >
                        Não foi possível concluir
                    </Text>
                    <Text style={[
                        styles.avisoModalMensagem,
                        { color: theme.colors.textSecondary }
                    ]}>
                        {erro}
                    </Text>
                    <Button mode="contained" onPress={() => setErro('')}>
                        OK
                    </Button>
                </View>
            </View>
        );
    }

    function abrirDialogo(
`,
        'Inserir aviso acima do card'
    );

    texto = trocarUma(
        texto,
        `                        onRequestClose={
                            fecharEscolhaPrateleira
                        }`,
        `                        onRequestClose={erro ? () => setErro('') : fecharEscolhaPrateleira}`,
        'Interceptar voltar no seletor de prateleiras'
    );

    texto = trocarUma(
        texto,
        `                                </ScrollView>
                            </KeyboardAvoidingView>
                        </View>
                    </Modal>`,
        `                                </ScrollView>
                            </KeyboardAvoidingView>
                            {Boolean(erro) && renderAvisoSobreModal()}
                        </View>
                    </Modal>`,
        'Exibir aviso sobre o seletor manual'
    );

    texto = trocarUma(
        texto,
        `                onRequestClose={
                    fecharModalLivroComAnimacao
                }`,
        `                onRequestClose={erro ? () => setErro('') : fecharModalLivroComAnimacao}`,
        'Interceptar voltar no card do livro'
    );

    texto = trocarUma(
        texto,
        `                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <Portal>`,
        `                    </KeyboardAvoidingView>
                    {Boolean(erro) && renderAvisoSobreModal()}
                </View>
            </Modal>

            <Portal>`,
        'Exibir aviso acima do card do livro'
    );

    texto = trocarUma(
        texto,
        '                    visible={Boolean(erro)}',
        `                    visible={Boolean(erro) && !modalLivro && !(escolhendoPrateleira && origemEscolha === 'manual')}`,
        'Não duplicar Dialog do erro atrás do modal'
    );

    texto = trocarUma(
        texto,
        '    modalRoot: {\n',
        `    avisoModalOverlay: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 999,
        elevation: 999,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
        backgroundColor: 'rgba(0,0,0,0.6)'
    },
    avisoModalCard: {
        width: '100%',
        maxWidth: 360,
        borderRadius: 24,
        padding: 24,
        gap: 18,
        elevation: 12
    },
    avisoModalMensagem: {
        fontSize: 14,
        lineHeight: 21
    },
    modalRoot: {
`,
        'Estilos do aviso sobre o modal'
    );

    return texto;
}

function atualizarEstantes(texto) {
    const alteracoes = [
        [
            'const LARGURA_CAPA = 93;',
            'const LARGURA_CAPA = 80;'
        ],
        [
            'const ALTURA_CAPA = 140;',
            'const ALTURA_CAPA = 120;'
        ],
        [
            'const LARGURA_LOMBADA = 34;',
            'const LARGURA_LOMBADA = 29;'
        ],
        [
            'const ALTURA_LIVRO = 140;',
            'const ALTURA_LIVRO = 120;'
        ],
        [
            'const ALTURA_DEITADO = 25;',
            'const ALTURA_DEITADO = 21;'
        ],
        [
            'const LARGURA_DEITADO = 115;',
            'const LARGURA_DEITADO = 100;'
        ]
    ];

    for (const [antes, depois] of alteracoes) {
        texto = trocarUma(
            texto,
            antes,
            depois,
            `Reduzir dimensões: ${antes}`
        );
    }

    return texto;
}

function atualizarLeitura(texto) {
    const alteracoes = [
        [
            '    bookItem: {\n        width: 112,',
            '    bookItem: {\n        width: 96,'
        ],
        [
            '    bookCover: {\n        width: 102,\n        height: 155,',
            '    bookCover: {\n        width: 87,\n        height: 132,'
        ],
        [
            `    sessionBadge: {
        height: 28,
        borderRadius: 14,
        paddingHorizontal: 22,
        paddingTop: 26,
        paddingBottom: 2
    },
    bookItem: {`,
            `    sessionBadge: {
        height: 28,
        borderRadius: 14,
        paddingHorizontal: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5
    },
    sessionDot: {
        width: 6,
        height: 6,
        borderRadius: 3
    },
    sessionBadgeText: {
        fontSize: 10,
        fontWeight: '700'
    },
    booksRow: {
        minHeight: 185,
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: 4,
        paddingHorizontal: 24,
        paddingTop: 26,
        paddingBottom: 2
    },
    bookItem: {`
        ]
    ];

    for (const [antes, depois] of alteracoes) {
        texto = trocarUma(
            texto,
            antes,
            depois,
            `Reduzir livros em Leitura: ${antes.trim()}`
        );
    }

    return texto;
}

const tarefas = [
    [arquivos.catalogo, atualizarCatalogo],
    [arquivos.estantes, atualizarEstantes],
    [arquivos.leitura, atualizarLeitura]
];

try {
    const preparadas = tarefas.map(([arquivo, atualizar]) => {
        if (!fs.existsSync(arquivo)) {
            throw new Error(`Arquivo não encontrado: ${arquivo}`);
        }

        const original = fs.readFileSync(arquivo, 'utf8');

        const eol = original.includes('\r\n')
            ? '\r\n'
            : '\n';

        const atualizado = atualizar(
            original.replace(/\r\n/g, '\n')
        ).replace(/\n/g, eol);

        return {
            arquivo,
            original,
            atualizado
        };
    });

    // Verifica todos os arquivos antes de modificar qualquer um.
    for (const { arquivo, original, atualizado } of preparadas) {
        const backup = `${arquivo}.antes-ajustes-visuais.bak`;

        if (!fs.existsSync(backup)) {
            fs.writeFileSync(
                backup,
                original,
                'utf8'
            );
        }

        fs.writeFileSync(
            arquivo,
            atualizado,
            'utf8'
        );

        console.log(
            `Atualizado: ${path.relative(diretorioTelas, arquivo)}`
        );
    }

    console.log(
        'Ajustes aplicados. Reinicie o Expo e teste os três fluxos.'
    );
} catch (error) {
    console.error(
        `Não foi possível aplicar os ajustes: ${error.message}`
    );

    process.exitCode = 1;
}