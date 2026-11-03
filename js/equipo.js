"use strict";

class Equipo {

    nombre;
    codigoUCI;
    pais;
    director;
    categoria;
    paginaWeb;

    constructor(nombre, codigoUCI, pais) {
        this.nombre = nombre;
        this.codigoUCI = codigoUCI;
        this.pais = pais;
        this.director = "";
        this.categoria = "";
        this.paginaWeb = "";
    }

    rellenarAtributos(director, categoria, paginaWeb) {
        this.director = director;
        this.categoria = categoria;
        this.paginaWeb = paginaWeb;
    }

    datosBasicos() {
        return this.nombre + " (" + this.codigoUCI + ")";
    }

    getPais() {
        return this.pais;
    }

    getInformacionSecundaria() {
        return "<ul>" +
            "<li>Director: " + this.director + "</li>" +
            "<li>Categoría: " + this.categoria + "</li>" +
            "</ul>";
    }

    getPaginaWeb() {
        const parrafo = document.createElement("p");
        parrafo.textContent = "Ficha oficial del equipo: ";
        const enlace = document.createElement("a");
        enlace.href = this.paginaWeb;
        enlace.textContent = this.paginaWeb;
        parrafo.appendChild(enlace);
        document.querySelector("main > section").appendChild(parrafo);
    }
}

const jayco = new Equipo("Team Jayco AlUla", "JAY", "Australia");
jayco.rellenarAtributos("Rafael Valls Ferri", "UCI WorldTeam",
    "https://www.lavuelta.es/es/equipo/JAY/team-jayco-alula");

const seccion = document.createElement("section");

const titulo = document.createElement("h3");
titulo.textContent = jayco.datosBasicos() + " – " + jayco.getPais();
seccion.appendChild(titulo);

seccion.insertAdjacentHTML("beforeend", jayco.getInformacionSecundaria());

document.querySelector("main > h2").insertAdjacentElement("afterend", seccion);

jayco.getPaginaWeb();