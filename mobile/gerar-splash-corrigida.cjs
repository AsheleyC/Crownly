const fs = require('fs');
const path = require('path');

const pasta = path.join(
    __dirname,
    'assets',
    'animations'
);

const origem = path.join(
    pasta,
    'crownly-splash.json'
);

const destino = path.join(
    pasta,
    'crownly-splash-corrigido.json'
);

if (!fs.existsSync(origem)) {
    console.error(
        'Arquivo não encontrado:',
        origem
    );
    process.exit(1);
}

const original = JSON.parse(
    fs.readFileSync(origem, 'utf8')
);

const buscar = termo =>
    original.layers.find(
        item =>
            item.ty === 2 &&
            item.nm.toLowerCase().includes(termo)
    );

const coroaOriginal = buscar('coroa');
const brilhoOriginal = buscar('brilhos');

if (
    !coroaOriginal ||
    !brilhoOriginal ||
    !original.assets?.length
) {
    console.error(
        'O JSON não contém as imagens esperadas do Crownly.'
    );
    process.exit(1);
}

const facil = valor => ({
    a: 0,
    k: valor
});

const animar = pontos => ({
    a: 1,
    k: pontos.map(([t, valor], indice) => ({
        t,
        s: [valor],
        ...(indice < pontos.length - 1
            ? {
                o: {
                    x: 0.42,
                    y: 0
                },
                i: {
                    x: 0.58,
                    y: 1
                }
            }
            : {})
    }))
});

function camada(
    nome,
    refId,
    indice,
    posicao,
    escala,
    opacidade
) {
    return {
        ddd: 0,
        ind: indice,
        ty: 2,
        nm: nome,
        refId,
        sr: 1,
        ks: {
            o: animar(opacidade),
            r: facil(0),
            p: facil(posicao),
            a: facil(
                nome === 'Coroa'
                    ? [627, 627]
                    : [450, 450]
            ),
            s: facil([
                escala,
                escala,
                100
            ])
        },
        ao: 0,
        ip: 0,
        op: 192,
        st: 0,
        bm: 0
    };
}

const corrigido = {
    v: original.v || '5.7.4',
    fr: 60,
    ip: 0,
    op: 192,
    w: 440,
    h: 956,
    nm: 'Crownly Splash Corrigida',
    ddd: 0,
    assets: original.assets,
    layers: [
        camada(
            'Brilho direito',
            brilhoOriginal.refId,
            1,
            [322, 415, 0],
            23.5,
            [
                [0, 0],
                [18, 0],
                [60, 100],
                [192, 100]
            ]
        ),
        camada(
            'Brilho esquerdo',
            brilhoOriginal.refId,
            2,
            [118, 415, 0],
            23.5,
            [
                [0, 0],
                [12, 0],
                [52, 100],
                [192, 100]
            ]
        ),
        camada(
            'Coroa',
            coroaOriginal.refId,
            3,
            [220, 478, 0],
            26.6,
            [
                [0, 0],
                [65, 0],
                [110, 100],
                [192, 100]
            ]
        )
    ]
};

fs.writeFileSync(
    destino,
    JSON.stringify(corrigido)
);

console.log(
    'Splash corrigida criada em:',
    destino
);