
async function carregarResumo() {
    const totalAlunos = document.getElementById("totalAlunos");
    const totalTurmas = document.getElementById("totalTurmas");
    const totalPresencas = document.getElementById("totalPresencas");
const totalSolicitacoes = document.getElementById("totalSolicitacoes");
    const { data: { user }, error: erroLogin } =
        await supabaseClient.auth.getUser();

    if (erroLogin || !user) {
        window.location.href = "login.html";
        return;
    }

    const { data: perfil, error: erroPerfil } =
        await supabaseClient
            .from("perfis")
            .select("papel")
            .eq("usuario_id", user.id)
            .maybeSingle();

    if (erroPerfil || perfil?.papel !== "admin") {
        alert("Acesso permitido somente aos administradores.");
        window.location.href = "login.html";
        return;
    }

    // Conta todos os alunos cadastrados
    const { count: quantidadeAlunos, error: erroAlunos } =
        await supabaseClient
            .from("alunos")
            .select("*", { count: "exact", head: true });

    if (erroAlunos) {
        console.error("Erro ao contar alunos:", erroAlunos);
    } else {
        totalAlunos.textContent = quantidadeAlunos;
    }

    // Conta as seis turmas
    const { count: quantidadeTurmas, error: erroTurmas } =
        await supabaseClient
            .from("turmas")
            .select("*", { count: "exact", head: true });

    if (erroTurmas) {
        console.error("Erro ao contar turmas:", erroTurmas);
    } else {
        totalTurmas.textContent = quantidadeTurmas;
    }

    // Presenças do mês serão conectadas posteriormente
    totalPresencas.textContent = "--";
    // Conta solicitações de professores pendentes
const { count: quantidadeSolicitacoes, error: erroSolicitacoes } =
    await supabaseClient
        .from("solicitacoes_professores")
        .select("*", { count: "exact", head: true })
        .eq("status", "pendente");

if (erroSolicitacoes) {
    console.error("Erro ao contar solicitações:", erroSolicitacoes);
} else {
    totalSolicitacoes.textContent = quantidadeSolicitacoes;
}
}

carregarResumo();
