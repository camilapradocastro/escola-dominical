
const formLogin = document.getElementById("formLoginProfessor");
const mensagemLogin = document.getElementById("mensagemLogin");
const botaoLogin = document.getElementById("botaoLogin");
const linkRecuperar = document.getElementById("linkRecuperar");

// =====================================
// LOGIN DO PROFESSOR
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

        // Verificar se existe cadastro aprovado de professor
        const { data: professor, error: erroProfessor } = await supabaseClient
            .from("professores")
            .select("id, nome, usuario_id")
            .eq("usuario_id", data.user.id)
            .eq("ativo", true)
            .maybeSingle();

        if (erroProfessor) {
            throw erroProfessor;
        }

        if (!professor) {

            await supabaseClient.auth.signOut();

            mensagemLogin.textContent =
                "Acesso não autorizado. Seu cadastro ainda não foi aprovado ou está inativo.";

            return;
        }

        // Verificar se o professor possui turma ativa
        const { data: vinculos, error: erroVinculos } = await supabaseClient
            .from("professores_turmas")
            .select("id, turma_id")
           .eq("professor_id", professor.id)
            .eq("ativo", true);

        if (erroVinculos) {
            throw erroVinculos;
        }

        if (!vinculos || vinculos.length === 0) {

            await supabaseClient.auth.signOut();

            mensagemLogin.textContent =
                "Seu acesso foi aprovado, mas você ainda não possui uma turma vinculada. Procure a administração.";

            return;
        }

        // Login autorizado
        window.location.href = "area-professor.html";

    } catch (error) {

        console.error("Erro no login do professor:", error);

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
                    new URL("recuperar-senha.html", window.location.href).href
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
