"use strict";

class Menu {

    boton;
    menu;

    constructor() {
        this.boton = document.querySelector("header > button");
        //El primer <nav> del documento es el menú de la cabecera (las migas van después)
        this.menu = document.querySelector("nav");
        //bind() permite que this dentro de desplegar sea el objeto Menu
        //Si no se usase bind() this sería el botón pulsado
        this.boton.addEventListener("click", this.desplegar.bind(this));
    }

    desplegar() {
        const abierto = this.menu.classList.toggle("abierto");
        if (abierto) {
            this.boton.textContent = "x";
            this.boton.setAttribute("aria-expanded", "true");
        } else {
            this.boton.textContent = "☰";
            this.boton.setAttribute("aria-expanded", "false");
        }
    }
}

const menu = new Menu();
