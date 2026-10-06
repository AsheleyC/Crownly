const BASE_URL = String(process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');

function criarErro(mensagem, status = null, data = null) {
    const error = new Error(mensagem);
    error.status = status;
    error.data = data;
    return error;
}

export async function api(path, options = {}) {
    if (!BASE_URL) {
        throw criarErro('A URL da API não está configurada. Verifique EXPO_PUBLIC_API_URL no arquivo mobile/.env.');
    }

    const endpoint = path.startsWith('/') ? path : `/${path}`;

    let response;

    try {
        response = await fetch(`${BASE_URL}${endpoint}`, {
            ...options,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                ...options.headers
            }
        });
    } catch {
        throw criarErro('Não foi possível conectar ao servidor. Verifique se o backend está ligado e se o IP configurado no mobile está correto.');
    }

    let data = {};

    try {
        const texto = await response.text();

        if (texto) {
            try {
                data = JSON.parse(texto);
            } catch {
                data = {
                    mensagem: texto
                };
            }
        }
    } catch {
        data = {};
    }

    if (!response.ok) {
        throw criarErro(
            data?.mensagem || `Não foi possível concluir a solicitação. Código ${response.status}.`,
            response.status,
            data
        );
    }

    return data;
}