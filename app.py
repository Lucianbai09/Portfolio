from flask import Flask, render_template

from data import favourites, hobbies, takes, timeline

app = Flask(__name__)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/memories")
def memories():
    return render_template("memories.html", timeline=timeline)


@app.route("/identity")
def identity():
    return render_template("identity.html", favourites=favourites, hobbies=hobbies, takes=takes)


@app.route("/favicon.ico")
def favicon():
    return app.send_static_file("favicon.ico")


if __name__ == "__main__":
    app.run(debug=True)
