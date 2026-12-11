
const formCadastro = document.getElementById("formCadastro");
const mensagemCadastro = document.getElementById("mensagemCadastro");
const botaoCadastro = document.getElementById("botaoCadastro");

formCadastro.addEventListener("submit", async function(event) {
    event.preventDefault();

    const nome = document.getElementById("nome").value.trim();
    const email = document.getElementById("email").value.trim();
    const senha = document.getElementById("senha").value;
    const confirmarSenha = document.getElementById("confirmarSenha").value;

    mensagemCadastro.textContent = "";

    // Validar nome
    if (nome.length < 3) {
        mensagemCadastro.textContent = "Digite seu nome completo.";
        return;
    }

    // Validar senhas
    if (senha.length < 8) {
        mensagemCadastro.textContent =
            "A senha precisa ter pelo menos 8 caracteres.";
        return;
    }

    if (senha !== confirmarSenha) {
        mensagemCadastro.textContent = "As senhas não coincidem.";
        return;
    }

    botaoCadastro.disabled = true;
    botaoCadastro.textContent = "Enviando solicitação...";

    try {

        const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: senha,
            options: {
                data: {
                    nome: nome
                },
               emailRedirectTo: new URL("login.html", window.location.href).href
            }
        });

        if (error) {
            throw error;
        }

        // Evitar manter uma sessão aberta após o cadastro
        if (data.session) {
            await supabaseClient.auth.signOut();
        }

        formCadastro.reset();

        mensagemCadastro.textContent =
            "Solicitação enviada com sucesso! " +
            "Verifique seu e-mail para confirmar o cadastro, se solicitado. " +
            "Depois, aguarde a aprovação de um administrador.";

    } catch (error) {

        console.error("Erro no cadastro:", error);

        mensagemCadastro.textContent =
            "Não foi possível realizar o cadastro: " + error.message;

    } finally {

        botaoCadastro.disabled = false;
        botaoCadastro.textContent = "Solicitar cadastro";

    }
});
