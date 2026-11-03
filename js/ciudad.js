"use strict";
class Ciudad {

    nombre;
    pais;
    gentilicio;
    poblacion;
    latitud;
    longitud;
    altitud;

    constructor(nombre, pais, gentilicio) {
        this.nombre = nombre;
        this.pais = pais;
        this.gentilicio = gentilicio;
    }

    rellenarAtributos(poblacion, latitud, longitud, altitud) {
        this.poblacion = poblacion;
        this.latitud = latitud;
        this.longitud = longitud;
        this.altitud = altitud;
    }

    getCiudad() {
        return this.nombre;
    }

    getPais() {
        return this.pais;
    }

    getInformacionSecundaria() {
        return "<ul>" +
            "<li>Gentilicio: " + this.gentilicio + "</li>" +
            "<li>Población: " + this.poblacion.toLocaleString("es-ES") + " habitantes</li>" +
            "</ul>";
    }

    escribeCoordenadas() {
        const parrafo = document.createElement("p");
        parrafo.textContent = "Coordenadas del centro de la ciudad: latitud " + this.latitud +
            "°, longitud " + this.longitud + "°, altitud " + this.altitud + " m";
        document.querySelector("main > section").appendChild(parrafo);
    }
}

const andorra = new Ciudad("Andorra la Vella", "Andorra", "andorrano/a");
andorra.rellenarAtributos(24800, 42.5063, 1.5218, 1023);

const seccion = document.createElement("section");

const titulo = document.createElement("h3");
titulo.textContent = andorra.getCiudad() + " (" + andorra.getPais() + ")";
seccion.appendChild(titulo);

seccion.insertAdjacentHTML("beforeend", andorra.getInformacionSecundaria());

document.querySelector("main > h2").insertAdjacentElement("afterend", seccion);

andorra.escribeCoordenadas();