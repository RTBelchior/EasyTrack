package com.example.easytrack

import java.util.Locale

/** Jogador (corresponde à tabela utilizador + equipa_jogador). */
data class Jogador(
    val numero: Int,
    val nome: String,
    val posicao: String,
    val fcMax: Int,
    val fcRepouso: Int
)

/** Sessão guardada (corresponde à tabela sessao + resumo). */
data class SessaoResumo(
    val tipo: String,
    val titulo: String,
    val data: String,
    val duracao: String,
    val fcMedia: Int,
    val fcMax: Int
)

/** Zona de frequência cardíaca, calculada pela % da FC máxima. */
data class Zona(val numero: Int, val nome: String, val cor: Int) {
    companion object {
        fun de(fc: Int, fcMax: Int): Zona {
            if (fcMax <= 0) return Zona(1, "recuperação", R.color.azul)
            val pct = fc * 100 / fcMax
            return when {
                pct < 60 -> Zona(1, "recuperação", R.color.azul)
                pct < 70 -> Zona(2, "leve", R.color.teal)
                pct < 80 -> Zona(3, "aeróbico", R.color.verde)
                pct < 90 -> Zona(4, "intenso", R.color.laranja)
                else -> Zona(5, "máximo", R.color.vermelho)
            }
        }
    }
}

/** Mostra um número decimal à portuguesa (12,4). */
fun formatarDecimal(v: Float): String =
    String.format(Locale.forLanguageTag("pt-PT"), "%.1f", v)

/** Dados de exemplo. Mais tarde vêm da API / base de dados. */
object Dados {

    val jogadores = listOf(
        Jogador(1, "Miguel Antunes", "Guarda-redes", 188, 55),
        Jogador(4, "Rui Carvalho", "Fixo", 192, 54),
        Jogador(7, "Tiago Moreira", "Ala", 194, 50),
        Jogador(8, "André Costa", "Ala", 196, 51),
        Jogador(9, "Diogo Ferreira", "Pivô", 193, 53),
        Jogador(10, "Matheus Pirani", "Fixo", 195, 52),
        Jogador(11, "Pedro Lopes", "Ala", 197, 49),
        Jogador(14, "Hugo Martins", "Pivô", 191, 56),
        Jogador(17, "Nuno Ribeiro", "Ala", 195, 52),
        Jogador(20, "Bruno Sousa", "Fixo", 192, 55)
    )

    val sessoes = listOf(
        SessaoResumo("Jogo", "EasyTrack FC vs Leões", "06 dez", "40 min", 168, 191),
        SessaoResumo("Treino", "Treino de intensidade", "04 dez", "1 h 05", 152, 186),
        SessaoResumo("Pessoal", "Corrida leve", "02 dez", "32 min", 141, 168),
        SessaoResumo("Jogo", "Dragões vs EasyTrack FC", "29 nov", "40 min", 171, 193),
        SessaoResumo("Treino", "Treino tático", "27 nov", "55 min", 138, 172),
        SessaoResumo("Pessoal", "Caminhada", "25 nov", "48 min", 112, 131)
    )
}
