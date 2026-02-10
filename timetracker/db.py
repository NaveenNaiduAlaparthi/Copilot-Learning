import sqlite3
import os
from datetime import datetime
import uuid

DB_PATH = os.path.join(os.path.dirname(__file__), 'data', 'timetracker.db')

def init_db():
    """Initialize the database schema if it doesn't exist."""
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Projects table
    c.execute('''
        CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL
        )
    ''')
    
    # Tasks table
    c.execute('''
        CREATE TABLE IF NOT EXISTS tasks (
            id TEXT PRIMARY KEY,
            project_id TEXT,
            name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
        )
    ''')
    
    # Time entries table
    c.execute('''
        CREATE TABLE IF NOT EXISTS time_entries (
            id TEXT PRIMARY KEY,
            task_id TEXT NOT NULL,
            date TEXT NOT NULL,
            start_time TEXT NOT NULL,
            end_time TEXT,
            duration_seconds INTEGER,
            created_at TEXT NOT NULL,
            FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
        )
    ''')
    
    conn.commit()
    conn.close()

def get_db():
    """Get a connection to the database."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def gen_id():
    """Generate a short unique ID."""
    return str(uuid.uuid4())[:8]

# Projects
def create_project(name):
    """Create a new project."""
    conn = get_db()
    c = conn.cursor()
    project_id = gen_id()
    now = datetime.now().isoformat()
    try:
        c.execute(
            'INSERT INTO projects (id, name, created_at) VALUES (?, ?, ?)',
            (project_id, name, now)
        )
        conn.commit()
        return {'id': project_id, 'name': name, 'created_at': now}
    except sqlite3.IntegrityError:
        conn.close()
        return None
    finally:
        conn.close()

def get_projects():
    """Get all projects."""
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT id, name, created_at FROM projects ORDER BY name')
    projects = [dict(row) for row in c.fetchall()]
    conn.close()
    return projects

def update_project(project_id, name):
    """Update project name."""
    conn = get_db()
    c = conn.cursor()
    try:
        c.execute('UPDATE projects SET name = ? WHERE id = ?', (name, project_id))
        conn.commit()
        result = c.rowcount > 0
        conn.close()
        return result
    except sqlite3.IntegrityError:
        conn.close()
        return False

def delete_project(project_id):
    """Delete a project."""
    conn = get_db()
    c = conn.cursor()
    c.execute('DELETE FROM projects WHERE id = ?', (project_id,))
    conn.commit()
    result = c.rowcount > 0
    conn.close()
    return result

# Tasks
def create_task(name, project_id=None):
    """Create a new task."""
    conn = get_db()
    c = conn.cursor()
    task_id = gen_id()
    now = datetime.now().isoformat()
    c.execute(
        'INSERT INTO tasks (id, project_id, name, created_at) VALUES (?, ?, ?, ?)',
        (task_id, project_id, name, now)
    )
    conn.commit()
    conn.close()
    return {'id': task_id, 'project_id': project_id, 'name': name, 'created_at': now}

def get_tasks():
    """Get all tasks."""
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT id, project_id, name, created_at FROM tasks ORDER BY name')
    tasks = [dict(row) for row in c.fetchall()]
    conn.close()
    return tasks

def update_task(task_id, name, project_id=None):
    """Update task."""
    conn = get_db()
    c = conn.cursor()
    c.execute(
        'UPDATE tasks SET name = ?, project_id = ? WHERE id = ?',
        (name, project_id, task_id)
    )
    conn.commit()
    result = c.rowcount > 0
    conn.close()
    return result

def delete_task(task_id):
    """Delete a task."""
    conn = get_db()
    c = conn.cursor()
    c.execute('DELETE FROM tasks WHERE id = ?', (task_id,))
    conn.commit()
    result = c.rowcount > 0
    conn.close()
    return result

# Time entries
def create_entry(task_id, date, start_time):
    """Create a new time entry."""
    conn = get_db()
    c = conn.cursor()
    entry_id = gen_id()
    now = datetime.now().isoformat()
    c.execute(
        'INSERT INTO time_entries (id, task_id, date, start_time, created_at) VALUES (?, ?, ?, ?, ?)',
        (entry_id, task_id, date, start_time, now)
    )
    conn.commit()
    conn.close()
    return {
        'id': entry_id,
        'task_id': task_id,
        'date': date,
        'start_time': start_time,
        'end_time': None,
        'duration_seconds': None
    }

def get_entries_today(date):
    """Get all entries for today."""
    conn = get_db()
    c = conn.cursor()
    c.execute(
        'SELECT id, task_id, date, start_time, end_time, duration_seconds FROM time_entries WHERE date = ? ORDER BY start_time',
        (date,)
    )
    entries = [dict(row) for row in c.fetchall()]
    conn.close()
    return entries

def end_entry(entry_id, end_time):
    """End a time entry and calculate duration."""
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT start_time FROM time_entries WHERE id = ?', (entry_id,))
    row = c.fetchone()
    if not row:
        conn.close()
        return False
    
    start_h, start_m = map(int, row['start_time'].split(':'))
    end_h, end_m = map(int, end_time.split(':'))
    
    start_seconds = start_h * 3600 + start_m * 60
    end_seconds = end_h * 3600 + end_m * 60
    if end_seconds < start_seconds:
        end_seconds += 24 * 3600  # next day
    duration = end_seconds - start_seconds
    
    c.execute(
        'UPDATE time_entries SET end_time = ?, duration_seconds = ? WHERE id = ?',
        (end_time, duration, entry_id)
    )
    conn.commit()
    conn.close()
    return True

def delete_entry(entry_id):
    """Delete a time entry."""
    conn = get_db()
    c = conn.cursor()
    c.execute('DELETE FROM time_entries WHERE id = ?', (entry_id,))
    conn.commit()
    result = c.rowcount > 0
    conn.close()
    return result

def get_summary_today(date):
    """Get summary totals for today: by task, by project, by task per project."""
    conn = get_db()
    c = conn.cursor()
    
    # By task
    c.execute('''
        SELECT t.id, t.name, SUM(COALESCE(te.duration_seconds, 0)) as total_seconds
        FROM tasks t
        LEFT JOIN time_entries te ON t.id = te.task_id AND te.date = ?
        GROUP BY t.id, t.name
        HAVING COUNT(te.id) > 0 OR SUM(COALESCE(te.duration_seconds, 0)) > 0
        ORDER BY t.name
    ''', (date,))
    by_task = [{'task_id': row['id'], 'task_name': row['name'], 'total_seconds': row['total_seconds']} for row in c.fetchall()]
    
    # By project (including unassigned)
    c.execute('''
        SELECT 
            COALESCE(p.id, '__unassigned__') as project_id,
            COALESCE(p.name, 'Unassigned') as project_name,
            SUM(COALESCE(te.duration_seconds, 0)) as total_seconds
        FROM time_entries te
        JOIN tasks t ON te.task_id = t.id
        LEFT JOIN projects p ON t.project_id = p.id
        WHERE te.date = ?
        GROUP BY p.id, p.name
        ORDER BY COALESCE(p.name, 'Unassigned')
    ''', (date,))
    by_project = [{'project_id': row['project_id'], 'project_name': row['project_name'], 'total_seconds': row['total_seconds']} for row in c.fetchall()]
    
    # By task per project
    c.execute('''
        SELECT 
            COALESCE(p.id, '__unassigned__') as project_id,
            COALESCE(p.name, 'Unassigned') as project_name,
            t.id as task_id,
            t.name as task_name,
            SUM(COALESCE(te.duration_seconds, 0)) as total_seconds
        FROM time_entries te
        JOIN tasks t ON te.task_id = t.id
        LEFT JOIN projects p ON t.project_id = p.id
        WHERE te.date = ?
        GROUP BY p.id, p.name, t.id, t.name
        ORDER BY COALESCE(p.name, 'Unassigned'), t.name
    ''', (date,))
    by_task_per_project = [{
        'project_id': row['project_id'],
        'project_name': row['project_name'],
        'task_id': row['task_id'],
        'task_name': row['task_name'],
        'total_seconds': row['total_seconds']
    } for row in c.fetchall()]
    
    conn.close()
    
    return {
        'by_task': by_task,
        'by_project': by_project,
        'by_task_per_project': by_task_per_project
    }
