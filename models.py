"""Database models for HerCycle."""
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class Cycle(db.Model):
    """Represents a logged menstrual cycle."""

    __tablename__ = "cycles"

    id = db.Column(db.Integer, primary_key=True)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    cycle_length = db.Column(db.Integer, nullable=True)
    notes = db.Column(db.Text, nullable=True)

    def to_dict(self):
        """Serialize the cycle for JSON responses."""
        return {
            "id": self.id,
            "start_date": self.start_date.isoformat(),
            "end_date": self.end_date.isoformat(),
            "cycle_length": self.cycle_length,
            "notes": self.notes or "",
        }
