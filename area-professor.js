const nomeProfessor = document.getElementById("nomeProfessor");
const listaTurmas = document.getElementById("listaTurmas");
const mensagemTurmas = document.getElementById("mensagemTurmas");
const btnSair = document.getElementById("btnSair");

// Evita que nomes vindos do banco sejam interpretados como HTML.
function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

// Carrega os dados do professor e suas turmas.
async function carregarAreaProfessor() {
    try {
        const { data: respostaUsuario, error: erroUsuario } =
            await supabaseClient.auth.getUser();

        if (erroUsuario) throw erroUsuario;

        const usuario = respostaUsuario.user;

        if (!usuario) {
            window.location.href = "login-professor.html";
            return;
        }

        // Busca o cadastro ativo do professor.
        const { data: professor, error: erroProfessor } =
            await supabaseClient
                .from("professores")
                .select("id, nome")
              .eq("usuario_id", usuario.id)
                .eq("ativo", true)
                .maybeSingle();

        if (erroProfessor) throw erroProfessor;

        if (!professor) {
            await supabaseClient.auth.signOut();
            window.location.href = "login-professor.html";
            return;
        }

        nomeProfessor.textContent = `Olá, ${professor.nome}!`;

        // Busca somente os vínculos ativos desse professor.
        const { data: vinculos, error: erroVinculos } =
            await supabaseClient
                .from("professores_turmas")
                .select("turma_id")
               .eq("professor_id", professor.id)
                .eq("ativo", true);

        if (erroVinculos) throw erroVinculos;

        if (!vinculos || vinculos.length === 0) {
            listaTurmas.innerHTML =
                "<p>Você ainda não possui turmas vinculadas.</p>";
            return;
        }

        const idsTurmas = vinculos.map(vinculo => vinculo.turma_id);

        // Busca os nomes das turmas vinculadas.
        const { data: turmas, error: erroTurmas } =
            await supabaseClient
                .from("turmas")
                .select("id, nome")
                .in("id", idsTurmas);

        if (erroTurmas) throw erroTurmas;

        if (!turmas || turmas.length === 0) {
            listaTurmas.innerHTML =
                "<p>Não foi possível localizar suas turmas.</p>";
            return;
        }

       listaTurmas.innerHTML = turmas.map(turma => `
    <a href="turma-professor.html?id=${encodeURIComponent(turma.id)}"
       class="card-turma">
        <h3>${escaparHTML(turma.nome)}</h3>
        <p>Visualizar alunos e frequência</p>
    </a>
`).join("");

    } catch (error) {
        console.error("Erro ao carregar área do professor:", error);
        mensagemTurmas.textContent =
            "Não foi possível carregar suas informações. Tente novamente.";
    }
}

// Encerra a sessão.
btnSair.addEventListener("click", async function() {
    btnSair.disabled = true;
    btnSair.textContent = "Saindo...";

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        console.error("Erro ao sair:", error);
        mensagemTurmas.textContent = "Não foi possível encerrar a sessão.";
        btnSair.disabled = false;
        btnSair.textContent = "Sair";
        return;
    }

    window.location.href = "login-professor.html";
});

carregarAreaProfessor();