package com.example.easytrack

import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.widget.TextView
import androidx.fragment.app.Fragment
import com.google.android.material.button.MaterialButton

class AjustesFragment : Fragment(R.layout.fragment_ajustes) {

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val j = Simulador.eu.jogador
        view.findViewById<TextView>(R.id.tvConta).text = j.nome
        view.findViewById<TextView>(R.id.tvContaInfo).text =
            "${j.posicao} · FC máxima ${j.fcMax} bpm"

        val btnTreinador = view.findViewById<MaterialButton>(R.id.btnTreinador)
        val btnJogador = view.findViewById<MaterialButton>(R.id.btnJogador)

        fun atualizarBotoesRole() {
            val branco = requireContext().getColor(R.color.white)
            val texto = requireContext().getColor(R.color.texto)
            val fundo = requireContext().getColor(R.color.fundo)
            val transparente = Color.TRANSPARENT

            if (Simulador.userRole == "treinador") {
                // Treinador selecionado (Sólido branco)
                btnTreinador.backgroundTintList = ColorStateList.valueOf(branco)
                btnTreinador.setTextColor(fundo)
                btnTreinador.strokeWidth = 0

                // Jogador não selecionado (Transparente)
                btnJogador.backgroundTintList = ColorStateList.valueOf(transparente)
                btnJogador.setTextColor(texto)
                btnJogador.strokeWidth = (1.5f * resources.displayMetrics.density).toInt()
            } else {
                // Treinador não selecionado (Transparente)
                btnTreinador.backgroundTintList = ColorStateList.valueOf(transparente)
                btnTreinador.setTextColor(texto)
                btnTreinador.strokeWidth = (1.5f * resources.displayMetrics.density).toInt()

                // Jogador selecionado (Sólido branco)
                btnJogador.backgroundTintList = ColorStateList.valueOf(branco)
                btnJogador.setTextColor(fundo)
                btnJogador.strokeWidth = 0
            }
        }
        atualizarBotoesRole()

        btnTreinador.setOnClickListener {
            Simulador.userRole = "treinador"
            reiniciarMain()
        }
        btnJogador.setOnClickListener {
            Simulador.userRole = "jogador"
            reiniciarMain()
        }

        view.findViewById<View>(R.id.btnSair).setOnClickListener {
            val intent = Intent(requireContext(), LoginActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            startActivity(intent)
        }
    }

    private fun reiniciarMain() {
        val intent = Intent(requireContext(), MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            startActivity(intent)
    }
}
