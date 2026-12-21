package com.example.easytrack

import android.content.Intent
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
            if (Simulador.userRole == "treinador") {
                btnTreinador.setBackgroundColor(requireContext().getColor(R.color.white))
                btnTreinador.setTextColor(requireContext().getColor(R.color.fundo))
                btnJogador.setTextColor(requireContext().getColor(R.color.texto))
            } else {
                btnTreinador.setTextColor(requireContext().getColor(R.color.texto))
                btnJogador.setBackgroundColor(requireContext().getColor(R.color.white))
                btnJogador.setTextColor(requireContext().getColor(R.color.fundo))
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
