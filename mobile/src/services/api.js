const BASE_URL = 'http://S192.168.200.158:3000';

export async function api(path, options = {}) {
    const response = await fetch(`${BASE_URL}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
        },
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.mensagem || 'Erro na requisição.');
    }

    return data;
}