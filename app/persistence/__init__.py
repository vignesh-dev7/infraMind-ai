def __init__(self, database_url: str | None = None):
    url = (
        normalize_database_url(database_url)
        if database_url
        else get_database_url()
    )

    engine_kwargs = {"pool_pre_ping": True}

    if url.get_backend_name() == "sqlite":
        # FastAPI runs sync endpoints in a thread pool.
        engine_kwargs["connect_args"] = {
            "check_same_thread": False,
            "timeout": 30,
        }
    else:
        engine_kwargs["pool_size"] = get_pool_max_size()

    self._engine = create_engine(url, **engine_kwargs)
    metadata.create_all(self._engine)