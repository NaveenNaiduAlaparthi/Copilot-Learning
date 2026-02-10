from flask import Flask, jsonify, request
from datetime import datetime
import db

app = Flask(__name__, static_folder='static', static_url_path='')

@app.before_request
def initialize():
    """Initialize database on first run."""
    db.init_db()

@app.route('/')
def index():
    """Serve the main page."""
    return app.send_static_file('index.html')

# ==================== Projects ====================

@app.route('/api/projects', methods=['GET'])
def get_projects():
    """Get all projects."""
    projects = db.get_projects()
    return jsonify(projects)

@app.route('/api/projects', methods=['POST'])
def create_project():
    """Create a new project."""
    data = request.json
    if not data or 'name' not in data or not data['name'].strip():
        return jsonify({'error': 'name required'}), 400
    
    name = data['name'].strip()
    if len(name) > 50:
        return jsonify({'error': 'name too long (max 50 chars)'}), 400
    
    result = db.create_project(name)
    if result:
        return jsonify(result), 201
    else:
        return jsonify({'error': 'project already exists'}), 400

@app.route('/api/projects/<project_id>', methods=['PUT'])
def update_project(project_id):
    """Update project name."""
    data = request.json
    if not data or 'name' not in data or not data['name'].strip():
        return jsonify({'error': 'name required'}), 400
    
    name = data['name'].strip()
    if len(name) > 50:
        return jsonify({'error': 'name too long (max 50 chars)'}), 400
    
    if db.update_project(project_id, name):
        return jsonify({'id': project_id, 'name': name}), 200
    else:
        return jsonify({'error': 'not found'}), 404

@app.route('/api/projects/<project_id>', methods=['DELETE'])
def delete_project(project_id):
    """Delete a project."""
    if db.delete_project(project_id):
        return '', 204
    else:
        return jsonify({'error': 'not found'}), 404

# ==================== Tasks ====================

@app.route('/api/tasks', methods=['GET'])
def get_tasks():
    """Get all tasks."""
    tasks = db.get_tasks()
    return jsonify(tasks)

@app.route('/api/tasks', methods=['POST'])
def create_task():
    """Create a new task."""
    data = request.json
    if not data or 'name' not in data or not data['name'].strip():
        return jsonify({'error': 'name required'}), 400
    
    name = data['name'].strip()
    if len(name) > 50:
        return jsonify({'error': 'name too long (max 50 chars)'}), 400
    
    project_id = data.get('project_id')
    result = db.create_task(name, project_id)
    return jsonify(result), 201

@app.route('/api/tasks/<task_id>', methods=['PUT'])
def update_task(task_id):
    """Update task."""
    data = request.json
    if not data or 'name' not in data or not data['name'].strip():
        return jsonify({'error': 'name required'}), 400
    
    name = data['name'].strip()
    if len(name) > 50:
        return jsonify({'error': 'name too long (max 50 chars)'}), 400
    
    project_id = data.get('project_id')
    if db.update_task(task_id, name, project_id):
        return jsonify({'id': task_id, 'name': name, 'project_id': project_id}), 200
    else:
        return jsonify({'error': 'not found'}), 404

@app.route('/api/tasks/<task_id>', methods=['DELETE'])
def delete_task(task_id):
    """Delete a task."""
    if db.delete_task(task_id):
        return '', 204
    else:
        return jsonify({'error': 'not found'}), 404

# ==================== Time Entries ====================

@app.route('/api/entries/today', methods=['GET'])
def get_entries_today():
    """Get today's time entries."""
    today = datetime.now().strftime('%Y-%m-%d')
    entries = db.get_entries_today(today)
    
    # Find running entry
    running_entry_id = None
    for e in entries:
        if e['end_time'] is None:
            running_entry_id = e['id']
            break
    
    return jsonify({
        'entries': entries,
        'running_entry_id': running_entry_id
    })

@app.route('/api/entries', methods=['POST'])
def start_entry():
    """Start a new time entry."""
    data = request.json
    if not data or 'task_id' not in data:
        return jsonify({'error': 'task_id required'}), 400
    
    today = datetime.now().strftime('%Y-%m-%d')
    now = datetime.now().strftime('%H:%M')
    
    result = db.create_entry(data['task_id'], today, now)
    return jsonify(result), 201

@app.route('/api/entries/<entry_id>', methods=['PUT'])
def end_entry(entry_id):
    """End a time entry."""
    data = request.json
    if not data or 'end_time' not in data:
        return jsonify({'error': 'end_time required'}), 400
    
    if db.end_entry(entry_id, data['end_time']):
        return '', 204
    else:
        return jsonify({'error': 'not found'}), 404

@app.route('/api/entries/<entry_id>', methods=['DELETE'])
def delete_entry(entry_id):
    """Delete a time entry."""
    if db.delete_entry(entry_id):
        return '', 204
    else:
        return jsonify({'error': 'not found'}), 404

# ==================== Summary ====================

@app.route('/api/summary/today', methods=['GET'])
def summary_today():
    """Get today's summary."""
    today = datetime.now().strftime('%Y-%m-%d')
    summary = db.get_summary_today(today)
    return jsonify(summary)

if __name__ == '__main__':
    db.init_db()
    app.run(host='127.0.0.1', port=5000, debug=False)
