"""
Configurable Technical & Professional Skill Dictionary and Learning Recommendations.
Supports aliases, categories, and structured learning paths for Skill Gap Analysis.
"""

SKILL_TAXONOMY = [
    {
        "name": "Python",
        "category": "Programming",
        "aliases": ["python", "python3", "py"],
        "learning_topics": [
            "Python Data Structures & OOP",
            "Decorators, Generators & AsyncIO",
            "Writing Clean Pythonic Code (PEP 8) & Unit Testing with pytest"
        ],
    },
    {
        "name": "JavaScript",
        "category": "Programming",
        "aliases": ["javascript", "js", "es6", "ecmascript"],
        "learning_topics": [
            "ES6+ Modern Syntax, Promises & Async/Await",
            "DOM Manipulation & Event Loop Architecture",
            "Closure, Prototypes & Modular Bundling"
        ],
    },
    {
        "name": "TypeScript",
        "category": "Programming",
        "aliases": ["typescript", "ts"],
        "learning_topics": [
            "Static Typing, Interfaces & Generics",
            "Type Narrowing & Utility Types",
            "Integrating TypeScript with React & Node/REST APIs"
        ],
    },
    {
        "name": "Java",
        "category": "Programming",
        "aliases": ["java", "core java", "jdk"],
        "learning_topics": [
            "OOP Principles & Java Collections Framework",
            "Multithreading, Concurrency & Streams API",
            "Spring Boot Microservices Fundamentals"
        ],
    },
    {
        "name": "C++",
        "category": "Programming",
        "aliases": ["c++", "cpp"],
        "learning_topics": [
            "STL Containers, Iterators & Algorithms",
            "Memory Management, Pointers & Smart Pointers",
            "Modern C++17/20 Features"
        ],
    },
    {
        "name": "React",
        "category": "Web Frontend",
        "aliases": ["react", "reactjs", "react.js"],
        "learning_topics": [
            "React Hooks (useState, useEffect, useMemo, Custom Hooks)",
            "React Router, Context API & Component Composition",
            "State Management & Performance Optimization"
        ],
    },
    {
        "name": "Tailwind CSS",
        "category": "Web Frontend",
        "aliases": ["tailwind", "tailwindcss", "tailwind css"],
        "learning_topics": [
            "Utility-First Responsive Design & Flexbox/Grid",
            "Custom Themes, Dark Mode & Design Systems",
            "Component Styling Best Practices"
        ],
    },
    {
        "name": "HTML/CSS",
        "category": "Web Frontend",
        "aliases": ["html", "html5", "css", "css3"],
        "learning_topics": [
            "Semantic HTML5 & Web Accessibility (ARIA)",
            "Modern CSS Flexbox & CSS Grid Layouts",
            "Responsive Media Queries & Animations"
        ],
    },
    {
        "name": "Flask",
        "category": "Web Backend",
        "aliases": ["flask", "flask rest", "flask-restful"],
        "learning_topics": [
            "Flask Blueprints, Application Factory & Routing",
            "REST API Design, JWT Auth & Error Handling",
            "Flask-SQLAlchemy Integration & Migrations"
        ],
    },
    {
        "name": "FastAPI",
        "category": "Web Backend",
        "aliases": ["fastapi", "fast api"],
        "learning_topics": [
            "Pydantic Schemas & Automatic OpenAPI Docs",
            "Async Endpoints & Dependency Injection",
            "Production ASGI Deployment with Uvicorn"
        ],
    },
    {
        "name": "Django",
        "category": "Web Backend",
        "aliases": ["django", "drf", "django rest framework"],
        "learning_topics": [
            "Django ORM, Models & Admin Customization",
            "Django REST Framework Serializers & ViewSets",
            "Authentication & Middleware Architecture"
        ],
    },
    {
        "name": "Node.js",
        "category": "Web Backend",
        "aliases": ["node", "nodejs", "node.js", "express", "expressjs"],
        "learning_topics": [
            "Event-Driven Non-Blocking I/O & Streams",
            "Express.js Routing, Middleware & REST APIs",
            "Authentication & Error Handling in Node"
        ],
    },
    {
        "name": "REST API",
        "category": "Web Backend",
        "aliases": ["rest", "rest api", "restful", "restful api", "api design"],
        "learning_topics": [
            "HTTP Methods, Status Codes & Resource Modeling",
            "API Versioning, Pagination & Rate Limiting",
            "JWT Security & OpenAPI/Swagger Documentation"
        ],
    },
    {
        "name": "MySQL",
        "category": "Database",
        "aliases": ["mysql", "mysql 8", "innodb"],
        "learning_topics": [
            "Relational Schema Normalization (1NF-3NF) & Foreign Keys",
            "Joins, Subqueries, Window Functions & Aggregations",
            "Indexing, Query Optimization (EXPLAIN) & Transactions"
        ],
    },
    {
        "name": "PostgreSQL",
        "category": "Database",
        "aliases": ["postgresql", "postgres", "psql"],
        "learning_topics": [
            "Advanced SQL Queries, CTEs & JSONB",
            "B-Tree/GIN Indexing & Vacuuming",
            "ACID Transactions & Concurrency Control"
        ],
    },
    {
        "name": "SQL",
        "category": "Database",
        "aliases": ["sql", "tsql", "plsql"],
        "learning_topics": [
            "SELECT, JOINs, GROUP BY & Window Functions",
            "Schema Design, Constraints & Stored Procedures",
            "Query Tuning & Performance Diagnostics"
        ],
    },
    {
        "name": "MongoDB",
        "category": "Database",
        "aliases": ["mongodb", "mongo", "nosql"],
        "learning_topics": [
            "Document Modeling & Schema Patterns",
            "Aggregation Pipeline & Indexing",
            "Replication & Sharding Basics"
        ],
    },
    {
        "name": "SQLAlchemy",
        "category": "Database",
        "aliases": ["sqlalchemy", "orm"],
        "learning_topics": [
            "Declarative Models & Relationship Mappings",
            "Session Lifecycle & Eager vs Lazy Loading",
            "Database Migrations with Alembic"
        ],
    },
    {
        "name": "Machine Learning",
        "category": "AI & ML",
        "aliases": ["machine learning", "ml", "supervised learning", "unsupervised learning"],
        "learning_topics": [
            "Feature Engineering, Bias-Variance Tradeoff & Cross-Validation",
            "Regression, Classification & Ensemble Methods",
            "Model Evaluation Metrics (Precision, Recall, F1, ROC-AUC)"
        ],
    },
    {
        "name": "Scikit-learn",
        "category": "AI & ML",
        "aliases": ["scikit-learn", "sklearn", "scikit learn"],
        "learning_topics": [
            "Pipelines, ColumnTransformer & Preprocessing",
            "TF-IDF Vectorization & Cosine Similarity",
            "Hyperparameter Tuning with GridSearchCV"
        ],
    },
    {
        "name": "NLP",
        "category": "AI & ML",
        "aliases": ["nlp", "natural language processing", "text mining", "tf-idf", "tfidf"],
        "learning_topics": [
            "Text Tokenization, Lemmatization & Regex Information Extraction",
            "TF-IDF Vector Space Modeling & Cosine Similarity",
            "Named Entity Recognition & Sentence Embeddings"
        ],
    },
    {
        "name": "Deep Learning",
        "category": "AI & ML",
        "aliases": ["deep learning", "neural networks", "dl", "cnn", "rnn", "transformers"],
        "learning_topics": [
            "Backpropagation, Optimizers & Regularization",
            "CNNs, RNNs & Attention Mechanisms",
            "Transfer Learning with Pretrained Models"
        ],
    },
    {
        "name": "TensorFlow",
        "category": "AI & ML",
        "aliases": ["tensorflow", "keras", "tf"],
        "learning_topics": [
            "Keras Functional API & Custom Training Loops",
            "tf.data Pipelines & Model Checkpointing",
            "Exporting SavedModel for Serving"
        ],
    },
    {
        "name": "PyTorch",
        "category": "AI & ML",
        "aliases": ["pytorch", "torch"],
        "learning_topics": [
            "Tensors, Autograd & nn.Module",
            "Dataset & DataLoader Pipelines",
            "Training, Evaluation & ONNX Export"
        ],
    },
    {
        "name": "Pandas",
        "category": "Data Engineering",
        "aliases": ["pandas", "dataframe"],
        "learning_topics": [
            "Data Cleaning, Missing Value Imputation & Filtering",
            "GroupBy, Merge, Pivot Tables & Time Series",
            "Vectorized Operations for Performance"
        ],
    },
    {
        "name": "NumPy",
        "category": "Data Engineering",
        "aliases": ["numpy", "np"],
        "learning_topics": [
            "N-Dimensional Arrays & Broadcasting",
            "Linear Algebra & Vectorized Math",
            "Matrix Similarity Computations"
        ],
    },
    {
        "name": "Data Visualization",
        "category": "Data Engineering",
        "aliases": ["data visualization", "matplotlib", "seaborn", "recharts", "power bi", "tableau"],
        "learning_topics": [
            "Choosing Effective Chart Types for KPIs",
            "Interactive Dashboards with Recharts / BI Tools",
            "Statistical Visual Diagnostics"
        ],
    },
    {
        "name": "Docker",
        "category": "DevOps & Cloud",
        "aliases": ["docker", "dockerfile", "docker-compose", "containers"],
        "learning_topics": [
            "Writing Multi-Stage Dockerfiles",
            "Container Networking & Docker Compose Stacks",
            "Image Optimization & Security Scanning"
        ],
    },
    {
        "name": "Kubernetes",
        "category": "DevOps & Cloud",
        "aliases": ["kubernetes", "k8s", "helm"],
        "learning_topics": [
            "Pods, Deployments, Services & Ingress",
            "ConfigMaps, Secrets & Horizontal Pod Autoscaling",
            "Cluster Troubleshooting & Observability"
        ],
    },
    {
        "name": "AWS",
        "category": "DevOps & Cloud",
        "aliases": ["aws", "amazon web services", "ec2", "s3", "rds", "lambda"],
        "learning_topics": [
            "IAM Security, VPC Networking & EC2",
            "Managed Storage (S3) & Databases (RDS)",
            "Serverless Architecture & CloudWatch Monitoring"
        ],
    },
    {
        "name": "Git",
        "category": "DevOps & Cloud",
        "aliases": ["git", "github", "gitlab", "version control"],
        "learning_topics": [
            "Branching Strategies, Rebasing & Merge Conflict Resolution",
            "Pull Request Workflows & Code Reviews",
            "CI/CD Automation with GitHub Actions"
        ],
    },
    {
        "name": "CI/CD",
        "category": "DevOps & Cloud",
        "aliases": ["ci/cd", "cicd", "github actions", "jenkins"],
        "learning_topics": [
            "Automated Testing & Linting Pipelines",
            "Container Build & Registry Publishing",
            "Zero-Downtime Deployment Strategies"
        ],
    },
    {
        "name": "JWT Security",
        "category": "Security",
        "aliases": ["jwt", "oauth", "oauth2", "rbac", "authentication", "cybersecurity"],
        "learning_topics": [
            "Stateless JWT Signing, Expiry & Refresh Tokens",
            "Role-Based Access Control (RBAC) Enforcement",
            "Password Hashing (Werkzeug/Bcrypt) & OWASP Top 10"
        ],
    },
    {
        "name": "Linux",
        "category": "DevOps & Cloud",
        "aliases": ["linux", "ubuntu", "bash", "shell scripting"],
        "learning_topics": [
            "Process Management, Permissions & Networking Tools",
            "Bash Scripting & Automation",
            "Systemd Services & Log Inspection"
        ],
    },
]

_ALIAS_TO_CANONICAL = {}
_CANONICAL_TO_META = {}

for item in SKILL_TAXONOMY:
    canon = item["name"]
    _CANONICAL_TO_META[canon.lower()] = item
    _ALIAS_TO_CANONICAL[canon.lower()] = canon
    for alias in item.get("aliases", []):
        _ALIAS_TO_CANONICAL[alias.lower()] = canon


def normalize_skill_name(raw_name: str) -> str:
    if not raw_name:
        return ""
    cleaned = raw_name.strip().lower()
    if cleaned in _ALIAS_TO_CANONICAL:
        return _ALIAS_TO_CANONICAL[cleaned]
    return raw_name.strip()


def get_all_skills_metadata():
    return SKILL_TAXONOMY


def get_learning_topics_for_skill(skill_name: str):
    norm = normalize_skill_name(skill_name).lower()
    meta = _CANONICAL_TO_META.get(norm)
    if meta:
        return meta.get("learning_topics", [])
    return [
        f"Core Foundations & Official Documentation for {skill_name}",
        f"Hands-on Mini-Project Implementing {skill_name}",
        f"Testing & Production Best Practices in {skill_name}"
    ]
