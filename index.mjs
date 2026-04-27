import express from 'express';
import mysql from 'mysql2/promise';
import session from 'express-session';
import bcrypt from 'bcrypt';
const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));
//for Express to get values using the POST method
app.use(express.urlencoded({extended:true}));
app.use(session({
    secret: 'your-secret-key',
    resave: false,
    saveUninitialized: true
}));

//setting up database connection pool, replace values in red
const pool = mysql.createPool({
    host: "x71wqc4m22j8e3ql.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "raf75r08n7zd5356",
    password: "zjcnac7j466tft93",
    database: "aim59v409g7thmo2",
    connectionLimit: 10,
    waitForConnections: true
});

//routes
app.get('/', isAuthenticated, (req, res) => {
   res.render('home.ejs')
});

app.get('/login', (req, res) => {
   res.render('login.ejs', {loginError: null});
});

app.post('/loginProcess', async (req, res) => {
    let username = req.body.username;
    let password = req.body.password;

    let sql = `SELECT *
               FROM admin
               WHERE username = ?`;

    let hashPassword = ""; //initialize to empty string in case username is not found in db

    const [rows] = await pool.query(sql, [username]);

    if(rows.length > 0) { //username was found in db
        hashPassword = rows[0].password;
    }

    const match = await bcrypt.compare(password, hashPassword);

    if (match) {
        req.session.authenticated = true;
        res.redirect('/');
    } else {
        let loginError = "Wrong Credentials!";
        res.render("login.ejs", {loginError});
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

app.get('/addAuthor', isAuthenticated, async(req, res) => {
   res.render('addAuthor.ejs')
});

app.post('/addAuthor', isAuthenticated, async (req, res) => {
    let {firstName, lastName, dob, dod, sex, profession, country, portrait, bio} = req.body;

    let sql = `INSERT INTO authors
               (firstName, lastName, dob, dod, sex, profession, country, portrait, biography)
               VALUES
               (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    let sqlParams = [firstName, lastName, dob, dod || null, sex, profession, country, portrait, bio];

    const [rows] = await pool.query(sql, sqlParams);

   res.redirect('/authors');
});


app.get('/authors', isAuthenticated, async (req, res) => {
    let sql = `SELECT authorId, firstName, lastName, profession, country
               FROM authors
               ORDER BY lastName`;

    const [authors] = await pool.query(sql);

    console.log("authors =", authors);


   res.render('authors.ejs', {authors})
   
});


app.get('/updateAuthor', isAuthenticated, async (req, res) => {
    try {
        let authorId = req.query.authorId;
        console.log("req.query.authorId =", authorId);

        let sql = `SELECT authorId, firstName, lastName, biography, sex,
                          DATE_FORMAT(dob, '%Y-%m-%d') AS ISOdob,
                          DATE_FORMAT(dod, '%Y-%m-%d') AS ISOdod,
                          profession, country, portrait
                   FROM authors
                   WHERE authorId = ?`;

        const [authorInfo] = await pool.query(sql, [authorId]);

        console.log("authorInfo =", authorInfo);

        if (!authorInfo || authorInfo.length === 0) {
            return res.send(`No author found for authorId = ${authorId}`);
        }

        res.render('updateAuthor.ejs', { authorInfo });
    } catch (err) {
        console.log(err);
        res.send("Error loading update page");
    }
});

app.post('/updateAuthor', isAuthenticated, async(req, res) => {
    let {authorId, firstName, lastName, dob, dod, sex, profession, country, portrait, bio} = req.body;

    let sql = `UPDATE authors
               SET firstName = ?, lastName = ?, dob = ?, dod = ?, sex = ?, profession = ?, country = ?, portrait = ?, biography = ?
               WHERE authorId = ?`;
    let sqlParams = [firstName, lastName, dob, dod || null, sex, profession, country, portrait, bio, authorId];

    const [rows] = await pool.query(sql, sqlParams);

   res.redirect('/authors')
});

app.get('/deleteAuthor', isAuthenticated, async (req, res) => {
    try {
        let authorId = req.query.authorId;
        console.log("req.query.authorId =", authorId);

        let sql = `DELETE FROM authors WHERE authorId = ?`;
        const [rows] = await pool.query(sql, [authorId]);

        res.redirect('/authors');
    } catch (err) {
        console.log(err);
        res.send("Error deleting author");
    }
});


app.get('/quotes', isAuthenticated, async (req, res) => {
    let sql = `SELECT q.quoteId, q.quote, q.category, q.likes,
                    a.firstName, a.lastName
                    FROM quotes q
                    JOIN authors a ON q.authorId = a.authorId
                    ORDER BY q.quoteId`;

    const [quotes] = await pool.query(sql);

    console.log("quotes =", quotes);


   res.render('quotes.ejs', {quotes})
});

app.get('/addQuote', isAuthenticated, async (req, res) => {
    let sql = `SELECT authorId, firstName, lastName
              FROM authors
              ORDER BY lastName`;

    let sql2 = `SELECT DISTINCT category
                FROM quotes
                ORDER BY category`;

    const [authorList] = await pool.query(sql);
    const [categoryList] = await pool.query(sql2);

   res.render('addQuote.ejs', {authorList, categoryList})
});

app.post('/addQuote', isAuthenticated, async (req, res) => {
    let {quote, authorId, category} = req.body;

    let sql = `INSERT INTO quotes
               (quote, authorId, category, likes)
               VALUES
               (?, ?, ?, 0)`;
    let sqlParams = [quote, authorId, category];
    const [rows] = await pool.query(sql, sqlParams);

   res.redirect('/quotes');
});

app.get('/updateQuote', isAuthenticated, async (req, res) => {
    try {
        let quoteId = req.query.quoteId;
        console.log("req.query.quoteId =", quoteId);

        let sql = `SELECT *
                   FROM quotes
                   WHERE quoteId = ?`;

        const [quoteInfo] = await pool.query(sql, [quoteId]);

        console.log("quoteInfo =", quoteInfo);

        let sql2 = `SELECT authorId, firstName, lastName
                    FROM authors
                    ORDER BY lastName`;

        const [authorList] = await pool.query(sql2);

        let sql3 = `SELECT DISTINCT category
                    FROM quotes
                    ORDER BY category`;

        const [categoryList] = await pool.query(sql3);

        if (!quoteInfo || quoteInfo.length === 0) {
            return res.send(`No quote found for quoteId = ${quoteId}`);
        }

        res.render('updateQuote.ejs', {quoteInfo, authorList, categoryList});
    } catch (err) {
        console.log(err);
        res.send("Error loading update page");
    }
});

app.post('/updateQuote', isAuthenticated, async(req, res) => {
    let {quoteId, quote, category, authorId} = req.body;

    let sql = `UPDATE quotes
               SET quote = ?, category = ?, authorId = ?
               WHERE quoteId = ?`;
    let sqlParams = [quote, category, authorId, quoteId];

    const [rows] = await pool.query(sql, sqlParams);

   res.redirect('/quotes')
});

app.get('/deleteQuote', isAuthenticated, async (req, res) => {
    try {
        let quoteId = req.query.quoteId;
        console.log("req.query.quoteId =", quoteId);

        let sql = `DELETE FROM quotes WHERE quoteId = ?`;
        const [rows] = await pool.query(sql, [quoteId]);

        res.redirect('/quotes');
    } catch (err) {
        console.log(err);
        res.send("Error deleting quote");
    }
});

app.get("/dbTest", async(req, res) => {
   try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});//dbTest

function isAuthenticated(req, res, next) {
    if(req.session.authenticated) {
        next();
    } else {
        res.redirect('/login');
    }
}

app.listen(3003, ()=>{
    console.log("Express server running")
})