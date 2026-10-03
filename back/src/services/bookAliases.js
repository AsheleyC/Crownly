const ALIASES = [
    { titulo: 'Amor, Teoricamente', tituloOriginal: 'Love, Theoretically', autor: 'Ali Hazelwood' },
    { titulo: 'A Hipótese do Amor', tituloOriginal: 'The Love Hypothesis', autor: 'Ali Hazelwood' },
    { titulo: 'A Razão do Amor', tituloOriginal: 'Love on the Brain', autor: 'Ali Hazelwood' },
    { titulo: 'Não É Amor', tituloOriginal: 'Not in Love', autor: 'Ali Hazelwood' },
    { titulo: 'Noiva', tituloOriginal: 'Bride', autor: 'Ali Hazelwood' },
    { titulo: 'Xeque-Mate', tituloOriginal: 'Check & Mate', autor: 'Ali Hazelwood' },
    { titulo: 'Quarta Asa', tituloOriginal: 'Fourth Wing', autor: 'Rebecca Yarros' },
    { titulo: 'Chama de Ferro', tituloOriginal: 'Iron Flame', autor: 'Rebecca Yarros' },
    { titulo: 'Tempestade de Ônix', tituloOriginal: 'Onyx Storm', autor: 'Rebecca Yarros' },
    { titulo: 'O Príncipe Cruel', tituloOriginal: 'The Cruel Prince', autor: 'Holly Black' },
    { titulo: 'Corte de Espinhos e Rosas', tituloOriginal: 'A Court of Thorns and Roses', autor: 'Sarah J. Maas' },
    { titulo: 'Corte de Névoa e Fúria', tituloOriginal: 'A Court of Mist and Fury', autor: 'Sarah J. Maas' },
    { titulo: 'Corte de Asas e Ruína', tituloOriginal: 'A Court of Wings and Ruin', autor: 'Sarah J. Maas' },
    { titulo: 'Corte de Gelo e Estrelas', tituloOriginal: 'A Court of Frost and Starlight', autor: 'Sarah J. Maas' },
    { titulo: 'Corte de Chamas Prateadas', tituloOriginal: 'A Court of Silver Flames', autor: 'Sarah J. Maas' },
    { titulo: 'A Maldição do Tigre', tituloOriginal: "Tiger's Curse", autor: 'Colleen Houck' },
    { titulo: 'O Resgate do Tigre', tituloOriginal: "Tiger's Quest", autor: 'Colleen Houck' },
    { titulo: 'A Viagem do Tigre', tituloOriginal: "Tiger's Voyage", autor: 'Colleen Houck' },
    { titulo: 'O Destino do Tigre', tituloOriginal: "Tiger's Destiny", autor: 'Colleen Houck' },
    { titulo: 'A Seleção', tituloOriginal: 'The Selection', autor: 'Kiera Cass' },
    { titulo: 'A Elite', tituloOriginal: 'The Elite', autor: 'Kiera Cass' },
    { titulo: 'A Escolha', tituloOriginal: 'The One', autor: 'Kiera Cass' },
    { titulo: 'A Sereia', tituloOriginal: 'The Siren', autor: 'Kiera Cass' },
    { titulo: 'Eu e Esse Meu Coração', tituloOriginal: 'This Heart of Mine', autor: 'C. C. Hunter' },
    { titulo: 'O Fabricante de Lágrimas', tituloOriginal: 'The Tearsmith', autor: 'Erin Doom' },
    { titulo: 'Assistente do Vilão', tituloOriginal: 'Assistant to the Villain', autor: 'Hannah Nicole Maehrer' },
    { titulo: 'Aprendiz do Vilão', tituloOriginal: 'Apprentice to the Villain', autor: 'Hannah Nicole Maehrer' },
    { titulo: 'Aliada do Vilão', tituloOriginal: 'Accomplice to the Villain', autor: 'Hannah Nicole Maehrer' },
    { titulo: 'Quebrando o Gelo', tituloOriginal: 'Icebreaker', autor: 'Hannah Grace' },
    { titulo: 'Termos e Condições', tituloOriginal: 'Terms and Conditions', autor: 'Lauren Asher' },
    { titulo: 'Um Amor para Recordar', tituloOriginal: 'A Walk to Remember', autor: 'Nicholas Sparks' },
    { titulo: 'O Hobbit', tituloOriginal: 'The Hobbit', autor: 'J. R. R. Tolkien' }
];

function normalizarTexto(texto = '') {
    return String(texto)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function autorCompativel(a = '', b = '') {
    if (!a || !b) return true;

    const autorA = normalizarTexto(a);
    const autorB = normalizarTexto(b);

    if (autorA === autorB) return true;
    if (autorA.includes(autorB) || autorB.includes(autorA)) return true;

    const sobrenomeA = autorA.split(' ').filter(Boolean).pop();
    const sobrenomeB = autorB.split(' ').filter(Boolean).pop();

    return Boolean(sobrenomeA && sobrenomeB && sobrenomeA === sobrenomeB);
}

function encontrarAliasPorBusca(titulo) {
    const busca = normalizarTexto(titulo);

    return ALIASES.find(item => normalizarTexto(item.titulo) === busca) || null;
}

function encontrarAliasPorOriginal(tituloOriginal, autor = '') {
    const original = normalizarTexto(tituloOriginal);

    return ALIASES.find(item => {
        if (normalizarTexto(item.tituloOriginal) !== original) return false;
        return autorCompativel(item.autor, autor);
    }) || null;
}

function aplicarAlias(livro) {
    if (!livro) return null;

    const alias = encontrarAliasPorOriginal(livro.titulo, livro.autor);

    if (!alias) return livro;

    return {
        ...livro,
        titulo_original: livro.titulo,
        titulo: alias.titulo,
        autor: livro.autor || alias.autor,
        alias_crownly: true
    };
}

module.exports = { ALIASES, encontrarAliasPorBusca, encontrarAliasPorOriginal, aplicarAlias };