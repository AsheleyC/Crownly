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

function criarErroCancelamento() {
    const error = new Error('Requisição cancelada.');
    error.name = 'AbortError';

    return error;
}

function verificarCancelamento(signal) {
    if (signal?.aborted) {
        throw criarErroCancelamento();
    }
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

    const { signal, ...outrasOpcoes } = options;

    verificarCancelamento(signal);

    // Verifica se o corpo da requisição contém FormData.
    const enviandoArquivo =
        typeof FormData !== 'undefined' &&
        options.body instanceof FormData;

    const headers = {
        Accept: 'application/json',
        ...options.headers
    };

    // No envio de arquivos, o React Native define
    // automaticamente o Content-Type e o boundary.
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
            ...outrasOpcoes,
            signal,
            headers
        });
    } catch (error) {
        if (
            signal?.aborted ||
            error?.name === 'AbortError'
        ) {
            throw criarErroCancelamento();
        }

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

    verificarCancelamento(signal);

    let data = {};

    try {
        const respostaTexto = await response.text();

        verificarCancelamento(signal);

        if (respostaTexto) {
            try {
                data = JSON.parse(respostaTexto);
            } catch {
                data = {
                    mensagem: respostaTexto
                };
            }
        }
    } catch (error) {
        if (
            signal?.aborted ||
            error?.name === 'AbortError'
        ) {
            throw criarErroCancelamento();
        }

        throw criarErro(
            'Não foi possível processar a resposta do servidor.'
        );
    }

    verificarCancelamento(signal);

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