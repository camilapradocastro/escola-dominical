
const formNovaSenha = document.getElementById("formNovaSenha");
const mensagemSenha = document.getElementById("mensagemSenha");
const botaoSalvar = document.getElementById("botaoSalvar");

let sessaoRecuperacao = false;

// Verifica se o link recebido permite redefinir a senha
supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) {
        sessaoRecuperacao = true;
    }
});

formNovaSenha.addEventListener("submit", async function(event) {
    event.preventDefault();

    const senha = document.getElementById("novaSenha").value;
    const confirmacao = document.getElementById("confirmarSenha").value;

    if (senha.length < 8) {
        mensagemSenha.textContent =
            "A senha precisa ter pelo menos 8 caracteres.";
        return;
    }

    if (senha !== confirmacao) {
        mensagemSenha.textContent = "As senhas não coincidem.";
        return;
    }

    if (!sessaoRecuperacao) {
        mensagemSenha.textContent =
            "Link inválido ou expirado. Solicite um novo e-mail de recuperação.";
        return;
    }

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = "Salvando...";

    try {
        const { error } = await supabaseClient.auth.updateUser({
            password: senha
        });

        if (error) throw error;

        mensagemSenha.textContent =
            "Senha alterada com sucesso! Você já pode fazer login.";

        await supabaseClient.auth.signOut();

        setTimeout(() => {
            window.location.href = "login.html";
        }, 2000);

    } catch (error) {
        console.error(error);
        mensagemSenha.textContent =
            "Não foi possível alterar a senha. Solicite um novo link.";

    } finally {
        botaoSalvar.disabled = false;
        botaoSalvar.textContent = "Salvar nova senha";
    }
});
