
const formLogin = document.getElementById("formLogin");
const mensagemLogin = document.getElementById("mensagemLogin");
const botaoLogin = document.getElementById("botaoLogin");
const linkRecuperar = document.getElementById("linkRecuperar");

// =====================================
// LOGIN ADMINISTRATIVO
// =====================================

formLogin.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const senha = document.getElementById("senha").value;

    botaoLogin.disabled = true;
    botaoLogin.textContent = "Verificando...";
    mensagemLogin.textContent = "";

    try {

        // Autenticar no Supabase
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: senha
        });

        if (error) {
            throw error;
        }

        // Consultar perfil do usuário
        const { data: perfil, error: erroPerfil } = await supabaseClient
            .from("perfis")
            .select("nome, papel")
            .eq("usuario_id", data.user.id)
            .maybeSingle();

        if (erroPerfil) {
            throw erroPerfil;
        }

        // Permitir somente administradores
        if (!perfil || perfil.papel !== "admin") {

            await supabaseClient.auth.signOut();

            mensagemLogin.textContent =
                "Acesso não autorizado. Esta área é exclusiva dos administradores.";

            return;
        }

        // Login autorizado
        window.location.href = "admin.html";

    } catch (error) {

        console.error("Erro no login:", error);

        mensagemLogin.textContent =
            "Não foi possível entrar: " + error.message;

    } finally {

        botaoLogin.disabled = false;
        botaoLogin.textContent = "Entrar";

    }

});


// =====================================
// RECUPERAÇÃO DE SENHA
// =====================================

linkRecuperar.addEventListener("click", async function(event) {

    event.preventDefault();

    const email = document.getElementById("email").value.trim();

    if (!email) {

        mensagemLogin.textContent =
            "Digite seu e-mail antes de solicitar a recuperação.";

        document.getElementById("email").focus();

        return;
    }

    linkRecuperar.textContent = "Enviando...";
    linkRecuperar.style.pointerEvents = "none";

    mensagemLogin.textContent = "";

    try {

        const { error } = await supabaseClient.auth.resetPasswordForEmail(
            email,
            {
                redirectTo:
                    window.location.origin + "/recuperar-senha.html"
            }
        );

        if (error) {
            throw error;
        }

        mensagemLogin.textContent =
            "Solicitação enviada! Verifique sua caixa de entrada e também o spam.";

    } catch (error) {

        console.error("Erro na recuperação de senha:", error);

        mensagemLogin.textContent =
            "Erro ao enviar o e-mail: " + error.message;

    } finally {

        linkRecuperar.textContent = "Esqueci minha senha";
        linkRecuperar.style.pointerEvents = "auto";

    }

});
