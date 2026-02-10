# Time Tracker

A simple web-based time tracking application to log what you spend your time on throughout the day.

## Features

- **Quick Task Selection**: Select a project and task to track.
- **Timer Controls**: Start, pause, resume, and end timers for each task.
- **Switch Tasks**: Seamlessly switch between tasks (stops current, starts new).
- **Management**: Add, edit, and delete projects and tasks.
- **Summary Reports**: View totals by task, project, and task-per-project.
- **Today's Log**: See all time entries recorded for today.
- **Local Storage**: All data stored in SQLite database on your computer.

## Requirements

- Python 3.7 or later
- Flask 3.0.0
- Werkzeug 3.0.1

## Setup

### 1. Install Dependencies

Navigate to the project directory and install required packages:

```bash
pip install -r requirements.txt
```

### 2. Run the Application

Start the Flask web server:

```bash
python app.py
```

You should see output like:
```
 * Running on http://127.0.0.1:5000
```

### 3. Open in Browser

Open your web browser and navigate to:

```
http://localhost:5000
```

The application should load and be ready to use.

## Usage

### Recording Time

1. **Select a Project** (optional): Choose a project from the dropdown, or leave blank for unassigned tasks.
2. **Select a Task**: Choose a task from the dropdown. You can also create new tasks on the fly using the "Add Task" section.
3. **Click Start**: Begin tracking time for the selected task.
4. **Watch the Timer**: The timer will count up from 00:00:00.

### Controlling the Timer

- **Pause**: Freezes the timer without stopping it.
- **Resume**: Continues from a paused state.
- **End**: Stops the timer and saves the entry. You can immediately start another task.

### Switching Tasks

Simply select a different task and click **Start**. The application will automatically end the current task and start the new one in a single action.

### Managing Projects & Tasks

In the **Projects & Tasks** section:

- **Add Project**: Enter a project name (max 50 chars) and click "Add Project".
- **Add Task**: Select a project, enter a task name, and click "Add Task".
- **Edit**: Click "Edit" next to any project or task to rename it.
- **Delete**: Click "Delete" to remove a project or task. This will also delete all associated time entries.

### Viewing Summaries

At the bottom of the page, you'll see three summary tables:

1. **By Task**: Total time spent on each task.
2. **By Project**: Total time spent across all tasks in each project (or unassigned).
3. **By Task per Project**: Detailed breakdown of tasks within each project.

All summaries update automatically as you record time.

### Today's Log

The **Today's Log** section shows every time entry recorded for today, displaying:

- Task name
- Project (if assigned)
- Start time (HH:MM)
- End time (HH:MM)
- Duration
- Delete button

## Data Storage

All data is stored in a local SQLite database at:

```
timetracker/data/timetracker.db
```

This file persists across sessions, so your data is safe and available even after restarting the application.

## Notes

- Time is recorded to the nearest minute.
- Today's data only: This version focuses on same-day tracking; historical data is not yet available.
- No user accounts: This is a single-user application designed to run locally.

## Stopping the Application

To stop the server, press `Ctrl+C` in your terminal.

## Troubleshooting

**Port 5000 already in use?**
If port 5000 is in use by another application, you can modify the port in `app.py`:
```python
app.run(host='127.0.0.1', port=5001, debug=False)  # Change 5001 to your preferred port
```

**Database Issues?**
If you encounter database errors, you can reset by deleting the `data/timetracker.db` file. A new database will be created on next run (all data will be lost).

## Future Enhancements

Possible features for future versions:

- Historical data viewing (past days/weeks/months)
- Time entry editing (change start/end times)
- Export to CSV
- Multi-day statistics and trends
- Recurring tasks
- Tags and categories
- Time budgets and alerts

---

Enjoy tracking your time!
