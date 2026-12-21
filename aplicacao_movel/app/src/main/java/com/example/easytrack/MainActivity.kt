package com.example.easytrack

import android.graphics.Color
import android.os.Bundle
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.fragment.app.Fragment
import com.google.android.material.bottomnavigation.BottomNavigationView

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        setContentView(R.layout.activity_main)

        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.main)) { v, insets ->
            val barras = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(barras.left, barras.top, barras.right, barras.bottom)
            insets
        }

        val nav = findViewById<BottomNavigationView>(R.id.bottomNav)
        if (Simulador.userRole == "jogador") {
            nav.menu.removeItem(R.id.nav_jogo)
        }
        nav.setOnItemSelectedListener { item ->
            val fragmento: Fragment = when (item.itemId) {
                R.id.nav_painel -> PainelFragment()
                R.id.nav_jogo -> JogoFragment()
                R.id.nav_historico -> HistoricoFragment()
                R.id.nav_pulseira -> PulseiraFragment()
                else -> AjustesFragment()
            }
            supportFragmentManager.beginTransaction()
                .replace(R.id.container, fragmento)
                .commit()
            true
        }
        if (savedInstanceState == null) nav.selectedItemId = R.id.nav_painel
    }

    override fun onStart() {
        super.onStart()
        Simulador.iniciar()
    }

    override fun onStop() {
        Simulador.parar()
        super.onStop()
    }
}
