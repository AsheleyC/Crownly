import React, {
    createContext,
    useContext,
    useEffect,
    useState,
} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { api } from '../services/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [usuario, setUsuario] = useState(null);
    const [token, setToken] = useState(null);
    const [carregando, setCarregando] = useState(true);

    useEffect(() => {
        carregarSessao();
    }, []);

    async function carregarSessao() {
        try {
            const tokenSalvo = await AsyncStorage.getItem('@crownly:token');

            if (!tokenSalvo) {
                return;
            }

            const usuarioAtual = await api('/auth/me', {
                headers: {
                    Authorization: `Bearer ${tokenSalvo}`,
                },
            });

            setToken(tokenSalvo);
            setUsuario(usuarioAtual);
        } catch {
            await AsyncStorage.removeItem('@crownly:token');
        } finally {
            setCarregando(false);
        }
    }

    async function login(login, senha) {
        const data = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                login,
                senha,
            }),
        });

        await AsyncStorage.setItem('@crownly:token', data.token);

        setToken(data.token);
        setUsuario(data.usuario);
    }

    async function cadastrar(nome, username, email, senha) {
        const data = await api('/auth/cadastro', {
            method: 'POST',
            body: JSON.stringify({
                nome,
                username,
                email,
                senha,
            }),
        });

        await AsyncStorage.setItem('@crownly:token', data.token);

        setToken(data.token);
        setUsuario(data.usuario);
    }

    async function logout() {
        await AsyncStorage.removeItem('@crownly:token');

        setToken(null);
        setUsuario(null);
    }

    return (
        <AuthContext.Provider
            value={{
                usuario,
                token,
                carregando,
                login,
                cadastrar,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}