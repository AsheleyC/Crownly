const nodemailer = require('nodemailer');

async function enviarCodigoRecuperacao(email, codigo) {
    const modo = process.env.EMAIL_MODE || 'development';

    if (modo === 'development') {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('O envio de e-mails não está configurado para produção.');
        }

        console.log('');
        console.log('====================================');
        console.log('CROWNLY - RECUPERAÇÃO DE SENHA');
        console.log(`Destinatário: ${email}`);
        console.log(`Código: ${codigo}`);
        console.log('Validade: 10 minutos');
        console.log('====================================');
        console.log('');

        return;
    }

    if (modo !== 'gmail') {
        throw new Error('Modo de envio de e-mail inválido.');
    }

    const usuario = process.env.EMAIL_USER;
    const senha = process.env.EMAIL_APP_PASSWORD;

    if (!usuario || !senha) {
        throw new Error('As credenciais de e-mail não foram configuradas.');
    }

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: usuario,
            pass: senha
        }
    });

    await transporter.sendMail({
        from: `"Crownly" <${usuario}>`,
        to: email,
        subject: 'Crownly - Recuperação de senha',
        text: `Seu código de recuperação do Crownly é ${codigo}. Ele expira em 10 minutos. Se você não solicitou a recuperação, ignore esta mensagem.`,
        html: `
            <div style="font-family: Arial, sans-serif; padding: 24px; color: #60447D;">
                <h2>Crownly</h2>
                <p>Recebemos uma solicitação para redefinir sua senha.</p>
                <p>Seu código de recuperação é:</p>
                <h1 style="letter-spacing: 8px; color: #A98BCC;">${codigo}</h1>
                <p>Este código expira em 10 minutos.</p>
                <p>Se você não fez essa solicitação, ignore este e-mail.</p>
            </div>
        `
    });
}

module.exports = { enviarCodigoRecuperacao };