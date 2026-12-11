-- ============================================================================
-- Catalog: the titles the library offers.
-- Tables: category, publisher, author, book, book_author
-- Soft delete: a row with deleted_at set is hidden but kept for history.
-- ============================================================================

-- category - subject area of a book
CREATE TABLE category (
    category_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

-- publisher - company that published a book
CREATE TABLE publisher (
    publisher_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL
);

-- author - person who wrote one or more books (soft delete)
CREATE TABLE author (
    author_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    deleted_at TIMESTAMPTZ
);

-- book - a title, not a physical item (soft delete)
-- The columns from description to rating are optional details for the catalog.
CREATE TABLE book (
    book_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    isbn VARCHAR(20) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    publication_year INTEGER CHECK (
        publication_year BETWEEN 1450 AND 2100
    ),
    category_id INTEGER NOT NULL REFERENCES category (category_id) ON UPDATE CASCADE,
    publisher_id INTEGER NOT NULL REFERENCES publisher (publisher_id) ON UPDATE CASCADE,
    description TEXT, -- summary shown on the book page
    page_count INTEGER CHECK (page_count > 0), -- length of this edition
    language VARCHAR(50), -- for example 'English'
    edition VARCHAR(100), -- for example '1st Edition'
    rating NUMERIC(2, 1) CHECK (rating BETWEEN 0 AND 5), -- score out of 5, one decimal
    deleted_at TIMESTAMPTZ
);

-- book_author - links books and authors (many to many)
CREATE TABLE book_author (
    book_id INTEGER NOT NULL REFERENCES book (book_id) ON DELETE CASCADE ON UPDATE CASCADE,
    author_id INTEGER NOT NULL REFERENCES author (author_id) ON DELETE CASCADE ON UPDATE CASCADE,
    PRIMARY KEY (book_id, author_id)
);

-- Catalog: look up active books by title or ISBN
CREATE INDEX idx_book_title ON book (title) WHERE deleted_at IS NULL;

CREATE INDEX idx_book_isbn ON book (isbn) WHERE deleted_at IS NULL;
