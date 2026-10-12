const BASE_URL = String(
    process.env.EXPO_PUBLIC_API_URL || ''
)
    .trim()
    .replace(/\/+$/, '');

function criarErro(mensagem, status = null, data = null) {
    const error = new Error(mensagem);

    error.status = status;
    error.data = data;

    return error;
}

export async function api(path, options = {}) {
    if (!BASE_URL) {
        throw criarErro(
            'A URL da API não está configurada. Verifique EXPO_PUBLIC_API_URL no arquivo mobile/.env.'
        );
    }

    const endpoint = path.startsWith('/')
        ? path
        : `/${path}`;

    const url = `${BASE_URL}${endpoint}`;

    // Detecta se estamos enviando uma fotografia
    // ou outro arquivo por FormData.
    const enviandoArquivo =
        typeof FormData !== 'undefined' &&
        options.body instanceof FormData;

    const headers = {
        Accept: 'application/json',
        ...options.headers
    };

    // Requisições normais continuam utilizando JSON.
    // Para FormData, deixamos o React Native definir
    // automaticamente multipart/form-data e boundary.
    if (enviandoArquivo) {
        delete headers['Content-Type'];
        delete headers['content-type'];
    } else if (
        options.body != null &&
        !headers['Content-Type'] &&
        !headers['content-type']
    ) {
        headers['Content-Type'] = 'application/json';
    }

    let response;

    try {
        response = await fetch(url, {
            ...options,
            headers
        });
    } catch (error) {
        console.error(
            'Erro de conexão com a API:',
            error
        );

        console.error(
            'Endereço da requisição:',
            url
        );

        throw criarErro(
            'Não foi possível conectar ao servidor. Verifique a conexão entre o celular e o backend.'
        );
    }

    let data = {};

    try {
        const respostaTexto = await response.text();

        if (respostaTexto) {
            try {
                data = JSON.parse(respostaTexto);
            } catch {
                data = {
                    mensagem: respostaTexto
                };
            }
        }
    } catch {
        data = {};
    }

    if (!response.ok) {
        const mensagem =
            data?.mensagem ||
            `Não foi possível concluir a solicitação. Código ${response.status}.`;

        throw criarErro(
            mensagem,
            response.status,
            data
        );
    }

    return data;
}