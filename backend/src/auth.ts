import { Router } from "express";
import bcrypt from "bcrypt";
import prisma from "./prisma";
import jwt from "jsonwebtoken";

const router = Router();

router.post("/register", async (req, res) => {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
        res.status(400).json({
            error: "Email, password and name are required"
        });
        return;
    }

    const existingUser = await prisma.user.findUnique({
        where: {
            email: email
        }
    });

    if (existingUser) {
        res.status(409).json({
            error: "Email already used"
        });
        return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
        data: {
            email: email,
            name: name,
            passwordHash: passwordHash
        },
        select: {
            id: true,
            email: true,
            name: true,
            emailVerified: true,
            createdAt: true
        }
    });

    res.status(201).json(user);
});

router.post("/login", async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        res.status(400).json({
            error: "Email and password are required"
        });
        return;
    }

    const user = await prisma.user.findUnique({
        where: {
            email: email
        }
    });

    if (!user || !user.passwordHash) {
        res.status(401).json({
            error: "Invalid email or password"
        });
        return;
    }

    const passwordIsValid = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!passwordIsValid) {
        res.status(401).json({
            error: "Invalid email or password"
        });
        return;
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
        throw new Error("JWT_SECRET is missing");
    }

    const token = jwt.sign(
        {
            userId: user.id
        },
        jwtSecret,
        {
            expiresIn: "1h"
        }
    );

    res.status(200).json({
        token: token,
        user: {
            id: user.id,
            email: user.email,
            name: user.name,
            emailVerified: user.emailVerified
        }
    });
});

export default router;