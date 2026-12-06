TECHNICAL = {
    "Python": [
        ("easy", "What is the difference between a list and a tuple in Python?"),
        ("medium", "What does a decorator do, and when would you write one?"),
        ("hard", "How does Python manage memory, and what roles do reference counting and garbage collection play?"),
    ],
    "SQL": [
        ("easy", "What is the difference between WHERE and HAVING?"),
        ("medium", "What is the difference between INNER JOIN and LEFT JOIN, and when would you use each?"),
        ("hard", "How would you find the second highest salary in a table, and what are the trade-offs between approaches?"),
    ],
    "PostgreSQL": [
        ("easy", "What is a primary key, and how does PostgreSQL enforce it?"),
        ("medium", "What is an index, and when can an index slow things down or fail to help?"),
        ("hard", "What is a transaction, and how do isolation levels affect concurrent reads?"),
    ],
    "FastAPI": [
        ("easy", "How does FastAPI use type hints and Pydantic to validate requests?"),
        ("medium", "What is dependency injection in FastAPI, and how would you use it to provide a database session?"),
        ("hard", "When would you choose async def over def for an endpoint, and what can go wrong if you block inside async def?"),
    ],
    "Docker": [
        ("easy", "What is the difference between a Docker image and a container?"),
        ("medium", "What does a Dockerfile do, and how do layers affect build speed?"),
        ("hard", "How do you keep data when a container is removed, and how do volumes differ from bind mounts?"),
    ],
    "Git": [
        ("easy", "What is the difference between git commit and git push?"),
        ("medium", "What is the difference between merge and rebase?"),
        ("hard", "You pushed a commit that contains a secret. What steps do you take?"),
    ],
    "React": [
        ("easy", "What is the difference between props and state?"),
        ("medium", "When does useEffect run, and what is its cleanup function for?"),
        ("hard", "Why does React need keys when rendering lists, and what bugs can wrong keys cause?"),
    ],
    "JavaScript": [
        ("easy", "What is the difference between let, const and var?"),
        ("medium", "How do promises and async/await handle asynchronous code?"),
        ("hard", "What is a closure, and how can it cause bugs inside loops?"),
    ],
    "AWS": [
        ("easy", "What is the difference between EC2 and S3?"),
        ("medium", "What is IAM, and why use roles instead of sharing access keys?"),
        ("hard", "How would you design a simple, highly available web application on AWS?"),
    ],
    "Kubernetes": [
        ("easy", "What is a pod in Kubernetes?"),
        ("medium", "What is the difference between a Deployment and a Service?"),
        ("hard", "How does Kubernetes perform a rolling update, and how would you roll one back?"),
    ],
    "REST API": [
        ("easy", "What do GET, POST, PUT, PATCH and DELETE mean in a REST API?"),
        ("medium", "What is the difference between a 401 and a 403 response, and when might you return 404 instead?"),
        ("hard", "How would you design pagination and filtering for an endpoint that returns a large collection?"),
    ],
    "Pytest": [
        ("easy", "What is an assertion in a test?"),
        ("medium", "What is a fixture, and why would you use one?"),
        ("hard", "How do you test code that depends on a database or a network call?"),
    ],
}

GENERIC_TEMPLATES = [
    ("easy", "Explain what {skill} is and where it is typically used."),
    ("medium", "Describe a problem you solved with {skill}, or how you would approach one."),
    ("hard", "What are the limits or trade-offs of {skill}, and when would you choose something else?"),
]

RESUME_TEMPLATES = [
    ("medium", "Your resume lists {skill}. Describe a specific task where you used it and what you would do differently now."),
    ("hard", "Your resume lists {skill}. What was the hardest problem you hit with it, and how did you debug it?"),
]

GAP_TEMPLATE = (
    "medium",
    "This job asks for {skill}, which is not on your resume. How would you get up to speed on it quickly?",
)

HR = [
    ("easy", "Tell me about yourself."),
    ("easy", "Why do you want to work here?"),
    ("easy", "What are your strengths and weaknesses?"),
    ("easy", "Where do you see yourself in five years?"),
    ("medium", "Tell me about a project you are proud of."),
    ("medium", "Tell me about a time you faced a difficult bug or problem. How did you solve it?"),
    ("medium", "Describe a time you disagreed with a teammate. What happened?"),
    ("medium", "How do you prioritise when you have several deadlines?"),
    ("medium", "Why should we hire you for this role?"),
    ("hard", "Tell me about a time you failed and what you learned from it."),
]