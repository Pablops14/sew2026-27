"use strict";
class Ciudad {

    nombre;
    pais;
    gentilicio;
    poblacion;
    latitud;
    longitud;
    altitud;
    apikey;
    temperatura;
    sensacionTermica;
    humedad;
    presion;
    velocidadViento;
    direccionViento;
    salidaSol;
    puestaSol;
    icono;
    descripcionTiempo;

    constructor(nombre, pais, gentilicio) {
        this.nombre = nombre;
        this.pais = pais;
        this.gentilicio = gentilicio;
        this.apikey = "4400a7aa5c34b267e4d5ebf232c35830";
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

    getMeteorologia() {
        const url = "https://api.openweathermap.org/data/2.5/weather?lat=" + this.latitud +
            "&lon=" + this.longitud + "&mode=xml&units=metric&lang=es&appid=" + this.apikey;
        //bind() permite que this dentro de success y error sea el objeto Ciudad
        $.ajax({
            dataType: "xml",
            url: url,
            method: "GET",
            success: function (datos) {
                this.procesarXML(datos);
            }.bind(this),
            error: function () {
                const error = $("<p></p>").text("No se ha podido obtener el tiempo meteorológico de OpenWeatherMap.");
                $("main > h2 + section").after(error);
            }.bind(this)
        });
    }

    procesarXML(datos) {
        const xml = $(datos);
        this.temperatura = xml.find("temperature").attr("value");
        this.sensacionTermica = xml.find("feels_like").attr("value");
        this.humedad = xml.find("humidity").attr("value");
        this.presion = xml.find("pressure").attr("value");
        this.velocidadViento = xml.find("wind > speed").attr("value");
        this.direccionViento = xml.find("wind > direction").attr("value") + "° (" +
            xml.find("wind > direction").attr("code") + ")";
        //Las horas del sol vienen en UTC sin la Z final: se añade para que Date las trate como UTC
        this.salidaSol = this.getHoraLocal(xml.find("sun").attr("rise"));
        this.puestaSol = this.getHoraLocal(xml.find("sun").attr("set"));
        this.icono = xml.find("weather").attr("icon");
        this.descripcionTiempo = xml.find("weather").attr("value");

        this.mostrarMeteorologia();
    }

    getHoraLocal(horaUTC) {
        return new Date(horaUTC + "Z").toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    }

    mostrarMeteorologia() {
        const hoy = new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });

        const seccionTiempo = $("<section></section>");
        seccionTiempo.append($("<h3></h3>").text("El tiempo meteorológico hoy (" + hoy + ")"));
        seccionTiempo.append($("<img />")
            .attr("src", "https://openweathermap.org/img/wn/" + this.icono + "@2x.png")
            .attr("alt", "Icono del tiempo: " + this.descripcionTiempo)
            .attr("width", "100")
            .attr("height", "100"));

        const lista = $("<ul></ul>");
        lista.append($("<li></li>").text("Temperatura: " + this.temperatura + " °C"));
        lista.append($("<li></li>").text("Sensación térmica: " + this.sensacionTermica + " °C"));
        lista.append($("<li></li>").text("Humedad: " + this.humedad + " %"));
        lista.append($("<li></li>").text("Presión atmosférica: " + this.presion + " hPa"));
        lista.append($("<li></li>").text("Velocidad del viento: " + this.velocidadViento + " m/s"));
        lista.append($("<li></li>").text("Dirección del viento: " + this.direccionViento));
        lista.append($("<li></li>").text("Salida del sol: " + this.salidaSol));
        lista.append($("<li></li>").text("Puesta del sol: " + this.puestaSol));
        seccionTiempo.append(lista);

        $("main > h2 + section").after(seccionTiempo);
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
andorra.getMeteorologia();