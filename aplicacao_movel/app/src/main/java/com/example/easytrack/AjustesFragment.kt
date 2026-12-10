package com.example.easytrack

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.TextView
import androidx.fragment.app.Fragment

class AjustesFragment : Fragment(R.layout.fragment_ajustes) {

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        val j = Simulador.eu.jogador
        view.findViewById<TextView>(R.id.tvConta).text = j.nome
        view.findViewById<TextView>(R.id.tvContaInfo).text =
            "${j.posicao} · FC máxima ${j.fcMax} bpm"

        view.findViewById<View>(R.id.btnSair).setOnClickListener {
            val intent = Intent(requireContext(), LoginActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            startActivity(intent)
        }
    }
}
