"""HerCycle Flask application."""
from datetime import date, datetime, timedelta
from statistics import mean

from flask import Flask, jsonify, redirect, render_template, request, url_for

from models import Cycle, db

FACTS = [
    "The average menstrual cycle is about 28 days, but anywhere from 21 to 35 days can be normal.",
    "Stress can delay or even skip a period by affecting hormone levels.",
    "Hydration helps reduce bloating and fatigue during menstruation.",
    "Regular exercise can reduce cramps and improve mood.",
    "Some people experience ovulation pain known as mittelschmerz.",
    "Menstrual blood is a mix of blood, uterine lining, and cervical mucus.",
    "Sleep can be disrupted during PMS due to hormonal shifts.",
    "A warm compress can ease menstrual cramps by relaxing muscles.",
    "Iron-rich foods help replenish iron lost during a period.",
    "Tracking cycles can help identify patterns and irregularities.",
    "Caffeine can sometimes worsen cramps and breast tenderness.",
    "The luteal phase is the time between ovulation and the next period.",
    "Progesterone rises after ovulation and can affect mood and energy.",
    "Menstrual cycles can change with age, stress, and lifestyle shifts.",
    "Light spotting can occur during ovulation in some people.",
    "PMS symptoms may include mood changes, bloating, and headaches.",
    "Cravings during a period are linked to blood sugar fluctuations.",
    "Hormonal birth control can alter cycle length and flow.",
    "PCOS can cause irregular cycles and longer gaps between periods.",
    "Endometriosis can cause severe pain and heavy periods.",
    "Menstrual cycles can be impacted by travel or time zone changes.",
    "Gentle stretching can help reduce lower back pain during a period.",
]


def create_app():
    """Application factory for HerCycle."""
    app = Flask(__name__)
    app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///database.db"
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    db.init_app(app)

    with app.app_context():
        db.create_all()

    def _parse_date(value):
        """Parse date string into date object."""
        return datetime.strptime(value, "%Y-%m-%d").date()

    def _cycle_length_from_previous(new_start):
        """Calculate cycle length based on previous entry."""
        last_cycle = Cycle.query.order_by(Cycle.start_date.desc()).first()
        if not last_cycle:
            return None
        return (new_start - last_cycle.start_date).days

    def _average_cycle_length():
        """Return average cycle length from last 5 entries."""
        recent = (
            Cycle.query.filter(Cycle.cycle_length.isnot(None))
            .order_by(Cycle.start_date.desc())
            .limit(5)
            .all()
        )
        if not recent:
            return None
        return round(mean([cycle.cycle_length for cycle in recent]))

    def _average_period_length():
        """Return average period duration from last 5 entries."""
        recent = (
            Cycle.query.order_by(Cycle.start_date.desc())
            .limit(5)
            .all()
        )
        if not recent:
            return None
        lengths = [(cycle.end_date - cycle.start_date).days + 1 for cycle in recent]
        return round(mean(lengths))

    @app.route("/")
    def index():
        """Render the homepage."""
        return render_template("index.html", facts=FACTS)

    @app.route("/history")
    def history():
        """Render the cycle history page."""
        cycles = Cycle.query.order_by(Cycle.start_date.desc()).all()
        return render_template("history.html", cycles=cycles)

    @app.route("/calendar")
    def calendar():
        """Render the calendar page."""
        return render_template("calendar.html")

    @app.route("/add_cycle", methods=["POST"])
    def add_cycle():
        """Add a new cycle entry."""
        payload = request.get_json(silent=True) or request.form
        start_date_str = payload.get("start_date", "")
        end_date_str = payload.get("end_date", "")
        notes = payload.get("notes", "").strip() if payload.get("notes") else ""
        errors = []

        if not start_date_str or not end_date_str:
            errors.append("Start date and end date are required.")
        else:
            try:
                start = _parse_date(start_date_str)
                end = _parse_date(end_date_str)
            except ValueError:
                errors.append("Dates must be valid.")
            else:
                if end < start:
                    errors.append("End date cannot be before start date.")

        if errors:
            return jsonify({"success": False, "errors": errors}), 400

        cycle_length = _cycle_length_from_previous(start)
        if cycle_length is not None and (cycle_length < 15 or cycle_length > 45):
            errors.append("Cycle length must be between 15 and 45 days.")

        if errors:
            return jsonify({"success": False, "errors": errors}), 400

        new_cycle = Cycle(
            start_date=start,
            end_date=end,
            cycle_length=cycle_length,
            notes=notes,
        )
        db.session.add(new_cycle)
        db.session.commit()
        return jsonify({"success": True})

    @app.route("/delete/<int:cycle_id>", methods=["POST"])
    def delete_cycle(cycle_id):
        """Delete a cycle entry."""
        cycle = Cycle.query.get_or_404(cycle_id)
        db.session.delete(cycle)
        db.session.commit()
        return redirect(url_for("history"))

    @app.route("/api/cycles")
    def api_cycles():
        """Provide cycle data for the frontend."""
        cycles = Cycle.query.order_by(Cycle.start_date.desc()).all()
        return jsonify([cycle.to_dict() for cycle in cycles])

    @app.route("/predict")
    def predict():
        """Return prediction data for the frontend."""
        last_cycle = Cycle.query.order_by(Cycle.start_date.desc()).first()
        avg_cycle = _average_cycle_length()
        avg_period = _average_period_length()
        if not last_cycle or not avg_cycle:
            return jsonify({"has_prediction": False})

        next_period_start = last_cycle.start_date + timedelta(days=avg_cycle)
        period_length = avg_period or 5
        next_period_end = next_period_start + timedelta(days=period_length - 1)
        ovulation = next_period_start - timedelta(days=14)
        fertile_start = ovulation - timedelta(days=2)
        fertile_end = ovulation + timedelta(days=2)

        return jsonify(
            {
                "has_prediction": True,
                "average_cycle_length": avg_cycle,
                "next_period_start": next_period_start.isoformat(),
                "next_period_end": next_period_end.isoformat(),
                "ovulation_date": ovulation.isoformat(),
                "fertile_start": fertile_start.isoformat(),
                "fertile_end": fertile_end.isoformat(),
            }
        )

    @app.route("/health")
    def health():
        """Simple health check."""
        return jsonify({"status": "ok", "date": date.today().isoformat()})

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)
