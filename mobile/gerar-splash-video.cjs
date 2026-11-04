const fs = require('fs');
const path = require('path');

const pasta = path.join(
    __dirname,
    'assets',
    'animations'
);

const original = JSON.parse(
    fs.readFileSync(
        path.join(pasta, 'crownly-splash.json'),
        'utf8'
    )
);

const imagem = nome =>
    original.layers.find(
        camada =>
            camada.ty === 2 &&
            camada.nm.toLowerCase().includes(nome)
    );

const coroa = imagem('coroa');
const brilhos = imagem('brilhos');

if (
    !coroa ||
    !brilhos ||
    !Array.isArray(original.assets)
) {
    throw new Error(
        'Não encontrei as imagens originais do Crownly.'
    );
}

const fixo = valor => ({
    a: 0,
    k: valor
});

const chaves = pontos => ({
    a: 1,
    k: pontos.map(([tempo, ...valor], indice) => ({
        t: tempo,
        s: valor,
        ...(indice < pontos.length - 1
            ? {
                o: { x: 0.42, y: 0 },
                i: { x: 0.58, y: 1 }
            }
            : {})
    }))
});

const fotograma = segundos =>
    Math.round(segundos * 60);

const opacidade = pontos =>
    chaves(
        pontos.map(([tempo, valor]) => [
            fotograma(tempo),
            valor
        ])
    );

const posicao = pontos =>
    chaves(
        pontos.map(([tempo, x, y]) => [
            fotograma(tempo),
            x,
            y
        ])
    );

const escala = pontos =>
    chaves(
        pontos.map(([tempo, tamanho]) => [
            fotograma(tempo),
            tamanho,
            tamanho
        ])
    );

function camada({
    nome,
    indice,
    refId,
    tamanho,
    local,
    alfa,
    movimento,
    tamanhos
}) {
    return {
        ddd: 0,
        ind: indice,
        ty: 2,
        nm: nome,
        refId,
        sr: 1,
        ks: {
            o: opacidade(alfa),
            r: fixo(0),
            p: movimento
                ? posicao(movimento)
                : fixo(local),
            a: fixo(tamanho),
            s: tamanhos
                ? escala(tamanhos)
                : fixo([100, 100])
        },
        ao: 0,
        ip: 0,
        op: 300,
        st: 0,
        bm: 0
    };
}

const corrigido = {
    v: original.v || '5.7.0',
    fr: 60,
    ip: 0,
    op: 300,
    w: 440,
    h: 956,
    nm: 'Crownly — Splash Figma',
    ddd: 0,
    assets: original.assets,
    layers: [
        camada({
            nome: 'Brilhos esquerda',
            indice: 1,
            refId: brilhos.refId,
            tamanho: [450, 450],
            local: [115, 415],
            alfa: [
                [0, 0],
                [0.25, 0],
                [0.75, 75],
                [1.2, 100],
                [2.55, 100],
                [2.85, 95],
                [3.35, 100],
                [3.65, 0],
                [3.92, 0],
                [4.22, 100],
                [5, 100]
            ],
            movimento: [
                [0, 220, 478],
                [0.4, 200, 468],
                [1.3, 115, 415],
                [3.5, 115, 415],
                [4.2, 115, 415],
                [5, 115, 415]
            ],
            tamanhos: [
                [0, 9],
                [0.4, 10],
                [1.3, 23.5],
                [4, 23.5],
                [5, 23.5]
            ]
        }),
        camada({
            nome: 'Brilhos direita',
            indice: 2,
            refId: brilhos.refId,
            tamanho: [450, 450],
            local: [325, 415],
            alfa: [
                [0, 0],
                [0.35, 0],
                [0.85, 60],
                [1.35, 100],
                [2.55, 100],
                [2.9, 100],
                [3.45, 100],
                [3.65, 0],
                [3.92, 0],
                [4.22, 100],
                [5, 100]
            ],
            movimento: [
                [0, 220, 478],
                [0.45, 240, 468],
                [1.35, 325, 415],
                [5, 325, 415]
            ],
            tamanhos: [
                [0, 9],
                [0.45, 10],
                [1.35, 23.5],
                [5, 23.5]
            ]
        }),
        camada({
            nome: 'Coroa original',
            indice: 3,
            refId: coroa.refId,
            tamanho: [627, 627],
            local: [220, 478],
            alfa: [
                [0, 0],
                [1.35, 0],
                [1.85, 100],
                [2.48, 100],
                [2.84, 0],
                [3.45, 0],
                [3.65, 0],
                [3.92, 0],
                [4.3, 100],
                [5, 100]
            ],
            tamanhos: [
                [0, 29.6],
                [1.35, 29.6],
                [1.85, 30],
                [2.48, 30],
                [3.92, 30],
                [4.3, 30],
                [5, 30]
            ]
        })
    ]
};

const destino = path.join(
    pasta,
    'crownly-splash-corrigido.json'
);

fs.writeFileSync(
    destino,
    JSON.stringify(corrigido)
);

console.log('Animação criada:', destino);
console.log('Duração: 5 segundos');